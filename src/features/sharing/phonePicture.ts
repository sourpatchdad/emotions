// How a phone makes the picture of a check-in. It is drawn on the device and waits in the app's own cache. What happens
// to it after that differs between an iPhone and Android, so each has a file of its own (reportFile.ios.ts, reportFile.android.ts).
import { Directory, File, Paths } from 'expo-file-system';
import { PixelRatio } from 'react-native';
import { dark, light } from '../../theme';
import { PICTURES } from '../backup/files';
import { layoutCard } from './card';
import { fileNameOf, type Contents } from './contents';
import { drawn } from './easelOrders';
import { measure } from './faces';
import { PICTURE, layoutReport, wordsOn } from './report';
import type { ReportOptions, ReportPage } from './reportFile';

/** Thrown when there is too much to fit one readable picture. */
export class PictureTooLongError extends Error {}

export type PhonePicture = { pages: ReportPage[]; ratio: number; uri: string; /** Deletes it. */ remove: () => void };

/** As sharp as in a browser: 1100 pixels across, less for a very long one, and no less than can be read. */
const SHARP = 2.5;
const MAX_SIDE = 16_000;
const MIN_SCALE = 1.25;

/** Each picture has a folder of its own, so one that is no longer wanted never takes the next one with it. */
let made = 0;
function newFolder() {
  const folder = new Directory(Paths.cache, PICTURES, `${Date.now()}-${++made}`);
  folder.create({ intermediates: true });
  return folder;
}

export async function makePicture(contents: Contents, { t, signal }: ReportOptions, maxPixels: number): Promise<PhonePicture> {
  const { card, look } = contents;
  const report = card ? layoutCard(contents, card, measure) : layoutReport(contents, t, PICTURE, measure);
  const scale = Math.min(SHARP, MAX_SIDE / report.height, Math.sqrt(maxPixels / (report.width * report.height)));
  if (scale < MIN_SCALE) throw new PictureTooLongError();
  // The picture has as many pixels as the screen would use for these points.
  const points = (side: number) => Math.round((side * scale) / PixelRatio.get());
  const png = await drawn({ report, card, palette: look === 'dark' ? dark : light, width: points(report.width), height: points(report.height) }, signal);
  const folder = newFolder();
  const remove = () => {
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
    remove();
    throw cause;
  }
  return { pages: [{ uri: file.uri, words: wordsOn(report.pages[0]) }], ratio: report.width / report.height, uri: file.uri, remove };
}
