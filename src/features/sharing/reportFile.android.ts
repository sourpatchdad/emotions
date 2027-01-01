// On Android a check-in goes as a picture or as text. React Native's own share sheet takes no file there, so the picture
// goes through expo-sharing. The app that was picked may still be reading it after the sheet closes, so a picture that was
// sent stays in the app's own cache until the next one is sent or the app starts again. One that was not is deleted with the page.
import { shareAsync } from 'expo-sharing';
import { Share } from 'react-native';
import type { Contents } from './contents';
import { makePicture } from './phonePicture';
import type { Format, ReportFile, ReportKind, ReportOptions, SendResult } from './reportFile';

export type * from './reportFile';
export { PictureTooLongError } from './phonePicture';

export const FORMATS: readonly Format[] = ['picture', 'text'];

/** Half of what an iPhone takes. Android holds the picture in memory more than once while it draws. */
const MAX_PIXELS = 8_000_000;

/** Deletes the last picture that was sent. */
let forgetLast: (() => void) | null = null;

/** True when sending opens a share sheet, false when it downloads. */
export function opensShareSheet(_format: Format): boolean {
  return true;
}

export async function makeReportFile(_kind: ReportKind, contents: Contents, options: ReportOptions): Promise<ReportFile> {
  const { pages, ratio, uri, remove } = await makePicture(contents, options, MAX_PIXELS);
  return {
    pages,
    ratio,
    send: async () => {
      if (forgetLast !== remove) forgetLast?.();
      forgetLast = remove;
      await shareAsync(uri, { mimeType: 'image/png' });
      // Android says that the sheet closed, and not what was picked in it.
      return 'opened';
    },
    release: () => {
      if (forgetLast !== remove) remove();
    },
  };
}

/** Hands plain text to the phone's share sheet. */
export async function sendText(_name: string, text: string): Promise<SendResult> {
  await Share.share({ message: text });
  // Android reports every closed sheet as shared, even one the person backed out of.
  return 'opened';
}
