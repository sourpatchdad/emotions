// Phone builds cannot hand a file to the share sheet yet, so they share text.
// The web build uses reportFile.web.ts.
import { Share } from 'react-native';
import type { CheckIn } from '../../storage/types';
import type { SaveResult } from '../backup/files';
import type { FormatCheckInsOptions } from './formatCheckIns';

export type ReportKind = 'picture' | 'pdf';

export type ReportFile = {
  /** Address of a picture of the first page. */
  preview: string;
  /** Width over height of the preview. */
  ratio: number;
  pages: number;
  /** Shares or downloads the file. Call it straight from a tap. */
  send: () => Promise<SaveResult>;
  /** Frees the preview. */
  release: () => void;
};

/** Thrown when there is too much to fit one readable picture. */
export class PictureTooLongError extends Error {}

export const reportFilesSupported: boolean = false;

/** True when `send` opens a share sheet, false when it downloads. */
export function opensShareSheet(): boolean {
  return true;
}

export async function makeReportFile(
  _kind: ReportKind,
  _name: string,
  _checkIns: readonly CheckIn[],
  _opts: FormatCheckInsOptions,
  _region?: string | null,
): Promise<ReportFile> {
  throw new Error('Sharing a file is not available here.');
}

/** Hands plain text to the phone's share sheet. */
export async function sendText(_name: string, text: string): Promise<SaveResult> {
  try {
    const { action } = await Share.share({ message: text });
    return action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch (cause) {
    if ((cause as Error)?.name === 'AbortError') return 'cancelled';
    throw cause;
  }
}
