import { coreColor } from '../components/history/coreColor';
import type { CheckIn } from '../db/types';
import { canShareFile, saveFile, type SaveResult } from '../backup/files.web';
import { fonts, light, ui } from '../theme';
import type { FormatCheckInsOptions } from './formatCheckIns';
import { picturesToPdf, type PdfPage } from './pdf';
import { PICTURE, layoutReport, paperFor, type Mark, type Measure, type ReportFont } from './report';
import type { ReportFile, ReportKind } from './reportFile';

export type { ReportFile, ReportKind } from './reportFile';

/**
 * Thrown when there is too much to fit one readable picture. Declared here and not imported: in the
 * web build './reportFile' is this file, so only types can come from it.
 */
export class PictureTooLongError extends Error {}

export const reportFilesSupported: boolean = true;

const FAMILY: Record<ReportFont, string> = {
  display: fonts.display,
  regular: ui.regular.fontFamily,
  medium: ui.medium.fontFamily,
  strong: ui.strong.fontFamily,
};
const cssFont = (font: ReportFont, size: number) => `${size}px ${FAMILY[font]}, sans-serif`;

// iPhone browsers draw at most 16.7 million pixels on one canvas and leave a larger one blank.
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 16_000;
/** Below this many pixels a point, small words stop being easy to read. */
const MIN_SCALE = 1.25;

function draw(marks: readonly Mark[], width: number, height: number, scale: number, paper: string) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the page.');
  ctx.scale(scale, scale);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  // What is shared is read on other screens and on paper, so it is always the light one.
  for (const m of marks) {
    if (m.kind === 'text') {
      ctx.font = cssFont(m.font, m.size);
      ctx.fillStyle = m.soft ? light.inkSoft : light.ink;
      ctx.fillText(m.text, m.x, m.y);
    } else if (m.kind === 'dot') {
      ctx.fillStyle = coreColor(m.coreId, 'light') ?? light.inkFaint;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = light.hair;
      ctx.fillRect(m.x, m.y, m.width, 1);
    }
  }
  return canvas;
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The page could not be drawn.'))), 'image/png'),
  );
}

/** Chrome puts toBlob off until it is idle, up to a second a page. This reads the page at once. */
function toJpeg(canvas: HTMLCanvasElement): Uint8Array {
  const [, data] = canvas.toDataURL('image/jpeg', 0.92).split(',');
  return Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
}

export function opensShareSheet(): boolean {
  return canShareFile(new File([''], 'a.pdf', { type: 'application/pdf' }));
}

export async function makeReportFile(
  kind: ReportKind,
  name: string,
  checkIns: readonly CheckIn[],
  opts: FormatCheckInsOptions,
  region?: string | null,
): Promise<ReportFile> {
  // A canvas falls back to another face in silence unless the fonts are already in.
  await Promise.all((Object.keys(FAMILY) as ReportFont[]).map((font) => document.fonts.load(cssFont(font, 16))));
  const pen = document.createElement('canvas').getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the page.');
  const measure: Measure = (text, font, size) => {
    pen.font = cssFont(font, size);
    return pen.measureText(text).width;
  };

  const { width, height, pages } = layoutReport(checkIns, opts, kind === 'pdf' ? paperFor(region) : PICTURE, measure);
  let file: File;
  let preview: Blob;
  if (kind === 'picture') {
    const scale = Math.min(2.5, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
    if (scale < MIN_SCALE) throw new PictureTooLongError();
    preview = await toPng(draw(pages[0], width, height, scale, light.bg));
    file = new File([preview], `${name}.png`, { type: 'image/png' });
  } else {
    const parts: PdfPage[] = [];
    // One page at a time, so a long month never holds every page's pixels at once.
    for (const marks of pages) {
      const canvas = draw(marks, width, height, 2.5, '#ffffff');
      parts.push({ jpeg: toJpeg(canvas), pixelWidth: canvas.width, pixelHeight: canvas.height });
      canvas.width = 0;
      // Let the screen answer a tap between pages.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    preview = new Blob([parts[0].jpeg as BlobPart], { type: 'image/jpeg' });
    file = new File([picturesToPdf(parts, width, height) as BlobPart], `${name}.pdf`, { type: 'application/pdf' });
  }
  const url = URL.createObjectURL(preview);
  return {
    preview: url,
    ratio: width / height,
    pages: pages.length,
    send: () => saveFile(file),
    release: () => URL.revokeObjectURL(url),
  };
}

export async function sendText(name: string, text: string): Promise<SaveResult> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (cause) {
      if ((cause as Error)?.name === 'AbortError') return 'cancelled';
      throw cause;
    }
  }
  return saveFile(new File([text], `${name}.txt`, { type: 'text/plain' }));
}
