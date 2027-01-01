import { canShareFile, saveFile } from '../backup/files.web';
import { dark, fonts, light, ui, type Palette } from '../../theme';
import { BODY } from '../../ui/art/bodyPlaces';
import { layoutCard } from './card';
import { fileNameOf, type Contents } from './contents';
import { drawBody, drawPainting } from './drawPainting.web';
import { picturesToPdf, type PdfPage } from './pdf';
import { PICTURE, layoutReport, paperFor, wordsOn, type Mark, type Measure, type ReportFont } from './report';
import type { Format, ReportFile, ReportKind, ReportOptions, SendResult } from './reportFile';

export type * from './reportFile';

/**
 * Thrown when there is too much to fit one readable picture. Declared here and not imported: in the
 * web build './reportFile' is this file, so only types can come from it.
 */
export class PictureTooLongError extends Error {}

export const FORMATS: readonly Format[] = ['picture', 'pdf', 'text'];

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

function draw(marks: readonly Mark[], width: number, height: number, scale: number, p: Palette, paper: string, art: { painting?: CanvasImageSource; body?: CanvasImageSource } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the page.');
  ctx.scale(scale, scale);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  for (const m of marks) {
    if (m.kind === 'text') {
      ctx.font = cssFont(m.font, m.size);
      ctx.fillStyle = m.soft ? p.inkSoft : p.ink;
      ctx.fillText(m.text, m.x, m.y);
    } else if (m.kind === 'painting') {
      if (art.painting) ctx.drawImage(art.painting, m.x, m.y, m.width, m.height);
    } else if (m.kind === 'body') {
      if (art.body) ctx.drawImage(art.body, m.x, m.y, m.width, m.height);
    } else if (m.kind === 'tie') {
      ctx.strokeStyle = ctx.fillStyle = p.ink;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.bend.x, m.bend.y);
      ctx.lineTo(m.end, m.bend.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.bg;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (m.kind === 'dot') {
      ctx.fillStyle = m.color ?? p.inkFaint;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.hair;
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

/** Asked for each format: a computer may share text and still download files. */
export function opensShareSheet(format: Format): boolean {
  if (format === 'text') return !!navigator.share;
  return canShareFile(format === 'pdf' ? pdfFile('a', '') : pngFile('a', ''));
}

const pdfFile = (name: string, data: BlobPart) => new File([data], `${name}.pdf`, { type: 'application/pdf' });
const pngFile = (name: string, data: BlobPart) => new File([data], `${name}.png`, { type: 'image/png' });

export async function makeReportFile(kind: ReportKind, contents: Contents, { t, region, signal }: ReportOptions): Promise<ReportFile> {
  // A canvas falls back to another face in silence unless the fonts are already in.
  await Promise.all((Object.keys(FAMILY) as ReportFont[]).map((font) => document.fonts.load(cssFont(font, 16))));
  const pen = document.createElement('canvas').getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the page.');
  const measure: Measure = (text, font, size) => {
    pen.font = cssFont(font, size);
    return pen.measureText(text).width;
  };

  const card = kind === 'picture' ? contents.card : null;
  const { width, height, pages } = card ? layoutCard(contents, card, measure) : layoutReport(contents, t, kind === 'pdf' ? paperFor(region) : PICTURE, measure);
  let file: File;
  let pictures: Blob[];
  const name = fileNameOf(contents, t);
  if (kind === 'picture') {
    const scale = Math.min(2.5, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
    if (scale < MIN_SCALE) throw new PictureTooLongError();
    const p = contents.look === 'dark' ? dark : light;
    const art = card
      ? { painting: await drawPainting(card.painting, Math.round(width * scale), p), body: card.body ? await drawBody(card.body.paint, Math.round(BODY.width * scale), p) : undefined }
      : {};
    const picture = await toPng(draw(pages[0], width, height, scale, p, p.bg, art));
    pictures = [picture];
    file = pngFile(name, picture);
  } else {
    const parts: PdfPage[] = [];
    // A PDF is read on paper too, so it is always the light one. One page at a time, so a long month never holds every page's pixels at once.
    for (const marks of pages) {
      // The person has already changed something, so nobody is waiting for this one.
      if (signal?.aborted) throw new Error('No longer needed.');
      const canvas = draw(marks, width, height, 2.5, light, '#ffffff');
      parts.push({ jpeg: toJpeg(canvas), pixelWidth: canvas.width, pixelHeight: canvas.height });
      canvas.width = 0;
      // Let the screen answer a tap between pages.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    pictures = parts.map((part) => new Blob([part.jpeg as BlobPart], { type: 'image/jpeg' }));
    file = pdfFile(name, picturesToPdf(parts, width, height) as BlobPart);
  }
  const urls = pictures.map((picture) => URL.createObjectURL(picture));
  return {
    pages: urls.map((uri, i) => ({ uri, words: wordsOn(pages[i]) })),
    ratio: width / height,
    send: () => saveFile(file),
    release: () => urls.forEach((url) => URL.revokeObjectURL(url)),
  };
}

export async function sendText(name: string, text: string): Promise<SendResult> {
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
