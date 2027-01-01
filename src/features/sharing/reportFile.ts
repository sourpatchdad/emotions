// What every build agrees on. A build never runs this file: iPhones use reportFile.ios.ts, Android reportFile.android.ts and
// the web build reportFile.web.ts.
import type { SaveResult } from '../backup/files';
import type { Contents, Translate } from './contents';

export type ReportKind = 'picture' | 'pdf';
export type Format = ReportKind | 'text';

/** 'opened' is a share sheet that never said what became of it. */
export type SendResult = SaveResult | 'opened';

/** One page as it will be sent: the address of its picture, and its words for a screen reader. */
export type ReportPage = { uri: string; words: string };

export type ReportFile = {
  pages: ReportPage[];
  /** Width over height of a page. */
  ratio: number;
  /** Shares or downloads the file. Call it straight from a tap. */
  send: () => Promise<SendResult>;
  /** Frees the pictures of the pages. */
  release: () => void;
};

export type ReportOptions = { t: Translate; region?: string | null; signal?: AbortSignal };

/** Thrown when there is too much to fit one readable picture. */
export class PictureTooLongError extends Error {}

export const FORMATS: readonly Format[] = ['text'];

/** True when sending opens a share sheet, false when it downloads. */
export function opensShareSheet(_format: Format): boolean {
  return true;
}

export async function makeReportFile(_kind: ReportKind, _contents: Contents, _options: ReportOptions): Promise<ReportFile> {
  throw new Error('Sharing a file is not available here.');
}

/** Hands plain text to the phone's share sheet. */
export async function sendText(_name: string, _text: string): Promise<SendResult> {
  throw new Error('Sharing is not available here.');
}
