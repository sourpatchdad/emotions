// Phone builds do not save or open copies yet, so Settings leaves the section out.
// The web build uses files.web.ts.

export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

export const backupSupported: boolean = false;

export async function saveTextFile(_name: string, _text: string): Promise<SaveResult> {
  throw new Error('Saving a copy is not available here.');
}

/** The text of the file the person picked, or null when they picked none. */
export async function pickTextFile(): Promise<string | null> {
  throw new Error('Restoring a copy is not available here.');
}
