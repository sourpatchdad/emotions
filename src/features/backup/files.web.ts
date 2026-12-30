import type { SaveResult } from './files';

const TYPE = 'application/json';

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The browser reads the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type { SaveResult };

/** A browser keeps no copy between visits. */
export function clearCopies(): void {}

/** True on a phone whose browser can hand this file to the share sheet. */
export function canShareFile(file: File): boolean {
  return !!globalThis.matchMedia?.('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] });
}

export function saveTextFile(name: string, text: string): Promise<SaveResult> {
  return saveFile(new File([text], name, { type: TYPE }));
}

/**
 * On a phone that can share files (iPhone), opens the share sheet, where Save to Files keeps
 * the file; a home screen app there has no downloads list. Everywhere else it downloads.
 * Call it straight from a tap, or the browser refuses to open the sheet.
 */
export async function saveFile(file: File): Promise<SaveResult> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (cause) {
      if ((cause as Error)?.name === 'AbortError') return 'cancelled';
      // Refused for another reason: download it instead.
    }
  }
  download(file);
  return 'downloaded';
}

export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `.json,${TYPE}`;
    input.style.display = 'none';
    const finish = () => input.remove();
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      finish();
      if (file) file.text().then(resolve, reject);
      else resolve(null);
    });
    input.addEventListener('cancel', () => {
      finish();
      resolve(null);
    });
    // Safari needs the input in the page to open its picker.
    document.body.appendChild(input);
    input.click();
  });
}
