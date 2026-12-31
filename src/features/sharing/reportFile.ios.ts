// On an iPhone or iPad a check-in goes as a picture or as text. The picture is made on the device, waits in the
// app's own cache while the share page is open, and is deleted with it.
import { Directory, File, Paths } from 'expo-file-system';
import { PixelRatio, Share } from 'react-native';
import { PICTURES } from '../backup/files';
import { layoutCard } from './card';
import { fileNameOf, type Contents } from './contents';
import { drawn } from './easelOrders';
import { measure } from './faces';
import { PICTURE, layoutReport, wordsOn } from './report';
import type { Format, ReportFile, ReportKind, ReportOptions, SendResult } from './reportFile';

export type * from './reportFile';

/** Thrown when there is too much to fit one readable picture. Declared here: at run time './reportFile' is this file. */
export class PictureTooLongError extends Error {}

export const FORMATS: readonly Format[] = ['picture', 'text'];

/** As sharp as in a browser: 1100 pixels across, less for a very long one, and no less than can be read. */
const SHARP = 2.5;
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 16_000;
const MIN_SCALE = 1.25;

/** Each picture has a folder of its own, so one that is no longer wanted never takes the next one with it. */
let made = 0;
function newFolder() {
  const folder = new Directory(Paths.cache, PICTURES, `${Date.now()}-${++made}`);
  folder.create({ intermediates: true });
  return folder;
}

/**
 * "Save Image" in the share sheet writes to Photos, which takes a permission this app does not ask for: without its
 * sentence in the build iOS closes an app that tries. Everything else in the sheet needs none, "Save to Files" included.
 */
const WITHOUT = ['com.apple.UIKit.activity.SaveToCameraRoll'];

/** True when sending opens a share sheet, false when it downloads. */
export function opensShareSheet(_format: Format): boolean {
  return true;
}

export async function makeReportFile(_kind: ReportKind, contents: Contents, { t, signal }: ReportOptions): Promise<ReportFile> {
  const { card } = contents;
  const report = card ? layoutCard(contents, card, measure) : layoutReport(contents, t, PICTURE, measure);
  const scale = Math.min(SHARP, MAX_SIDE / report.height, Math.sqrt(MAX_PIXELS / (report.width * report.height)));
  if (scale < MIN_SCALE) throw new PictureTooLongError();
  // The picture has as many pixels as the screen would use for these points.
  const points = (side: number) => Math.round((side * scale) / PixelRatio.get());
  const png = await drawn({ report, painting: card?.painting, width: points(report.width), height: points(report.height) }, signal);
  const folder = newFolder();
  const release = () => {
    try {
      if (folder.exists) folder.delete();
    } catch {
      // The next start of the app takes it away (clearCopies).
    }
  };
  const file = new File(folder, `${fileNameOf(contents, t)}.png`);
  try {
    if (signal?.aborted) throw new Error('No longer needed.');
    await file.write(png, { encoding: 'base64' });
  } catch (cause) {
    release();
    throw cause;
  }
  return {
    pages: [{ uri: file.uri, words: wordsOn(report.pages[0]) }],
    ratio: report.width / report.height,
    send: async () => {
      const { action } = await Share.share({ url: file.uri }, { excludedActivityTypes: WITHOUT });
      return action === Share.sharedAction ? 'shared' : 'cancelled';
    },
    release,
  };
}

/** Hands plain text to the share sheet. */
export async function sendText(_name: string, text: string): Promise<SendResult> {
  const { action } = await Share.share({ message: text });
  return action === Share.sharedAction ? 'shared' : 'cancelled';
}
