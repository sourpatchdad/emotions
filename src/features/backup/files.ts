// Saved copies on a phone. The web build uses files.web.ts.
// React Native's own share sheet takes a file only on iOS.
import { Directory, File, Paths } from 'expo-file-system';
import { Platform, Share } from 'react-native';

/** `shared` went to the app or place picked in a share sheet, `saved` is in a folder the person picked. */
export type SaveResult = 'shared' | 'downloaded' | 'saved' | 'cancelled';

const TYPE = 'application/json';

/** iOS opens the share sheet, where Save to Files is. Android asks for a folder. */
export function saveTextFile(name: string, text: string): Promise<SaveResult> {
  return Platform.OS === 'ios' ? shareFile(name, text) : saveToFolder(name, text);
}

/** Where a copy waits while the share sheet is open. */
const COPIES = 'copies';
/** And a picture, while its share page is open (reportFile.ios.ts). */
export const PICTURES = 'pictures';

function clear(name: string): void {
  try {
    const folder = new Directory(Paths.cache, name);
    if (folder.exists) folder.delete();
  } catch {
    // The next start tries again.
  }
}

/** Removes what was left behind when the app was closed with the share sheet open. */
export function clearCopies(): void {
  clear(COPIES);
  clear(PICTURES);
}

async function shareFile(name: string, text: string): Promise<SaveResult> {
  clear(COPIES);
  const folder = new Directory(Paths.cache, COPIES);
  folder.create();
  const file = new File(folder, name);
  try {
    await file.write(text);
    const { action } = await Share.share({ url: file.uri });
    return action === Share.dismissedAction ? 'cancelled' : 'shared';
  } finally {
    if (file.exists) file.delete();
  }
}

async function saveToFolder(name: string, text: string): Promise<SaveResult> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (cause) {
    if ((cause as { code?: string }).code === 'ERR_PICKER_CANCELLED') return 'cancelled';
    throw cause;
  }
  const file = folder.createFile(name, TYPE);
  try {
    await file.write(text);
  } catch (cause) {
    // Half a copy looks like a copy.
    file.delete();
    throw cause;
  }
  return 'saved';
}

/** The text of the file the person picked, or null when they picked none. */
export async function pickTextFile(): Promise<string | null> {
  // Every kind of file: phones do not agree on what a .json file is.
  const { result } = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (!result) return null;
  try {
    return await result.text();
  } finally {
    // iOS hands over a copy of its own. On Android this is the person's file.
    if (Platform.OS === 'ios') result.delete();
  }
}
