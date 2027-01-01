// On an iPhone or iPad a check-in goes as a picture or as text. The picture is made on the device, waits in the
// app's own cache while the share page is open, and is deleted with it.
import { Share } from 'react-native';
import type { Contents } from './contents';
import { makePicture } from './phonePicture';
import type { Format, ReportFile, ReportKind, ReportOptions, SendResult } from './reportFile';

export type * from './reportFile';
export { PictureTooLongError } from './phonePicture';

export const FORMATS: readonly Format[] = ['picture', 'text'];

const MAX_PIXELS = 16_000_000;

/**
 * "Save Image" in the share sheet writes to Photos, which takes a permission this app does not ask for: without its
 * sentence in the build iOS closes an app that tries. Everything else in the sheet needs none, "Save to Files" included.
 */
const WITHOUT = ['com.apple.UIKit.activity.SaveToCameraRoll'];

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
      const { action } = await Share.share({ url: uri }, { excludedActivityTypes: WITHOUT });
      return action === Share.sharedAction ? 'shared' : 'cancelled';
    },
    release: remove,
  };
}

/** Hands plain text to the share sheet. */
export async function sendText(_name: string, text: string): Promise<SendResult> {
  const { action } = await Share.share({ message: text });
  return action === Share.sharedAction ? 'shared' : 'cancelled';
}
