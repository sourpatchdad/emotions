// The file behind "Save a backup" and "Restore a backup": every check-in as plain JSON. The
// person keeps the file wherever they choose; the app sends it nowhere.
import { normalizeCheckIn, type CheckIn } from '../../domain/checkIn';

const APP = 'feelings-wheel';
/**
 * Version 1: every entry has a feeling and a body signal. Version 2: either can be null, and a
 * check-in can be a note alone. Both are read; an app that only knows version 1 refuses a newer
 * file instead of losing part of it.
 */
const VERSION = 2;

/** Thrown when a file is not a backup this version can read. */
export class BackupFormatError extends Error {
  constructor(
    message: string,
    /** Made by a newer version of the app, so updating would help. */
    readonly newer = false,
  ) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

export function serializeBackup(checkIns: readonly CheckIn[], now: Date): string {
  return JSON.stringify({ app: APP, version: VERSION, savedAt: now.toISOString(), checkIns }, null, 2);
}

/** Reads a backup. Every check-in must be whole, so a damaged file changes nothing. */
export function parseBackup(text: string): CheckIn[] {
  let file: { app?: unknown; version?: unknown; checkIns?: unknown } | null;
  try {
    // Some editors put a byte order mark at the start of a file they save.
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new BackupFormatError('Not JSON.');
  }
  if (file?.app !== APP || typeof file.version !== 'number' || file.version < 1) {
    throw new BackupFormatError('Not a backup of check-ins.');
  }
  if (file.version > VERSION) throw new BackupFormatError('Made by a newer version.', true);
  if (!Array.isArray(file.checkIns)) throw new BackupFormatError('Not a backup of check-ins.');
  const byId = new Map<string, CheckIn>();
  for (const raw of file.checkIns as Partial<CheckIn>[]) {
    if (typeof raw?.id !== 'string' || raw.id === '' || typeof raw.createdAt !== 'string') {
      throw new BackupFormatError('A check-in is missing its id or time.');
    }
    try {
      byId.set(raw.id, normalizeCheckIn(raw as CheckIn, raw.id, new Date()));
    } catch {
      throw new BackupFormatError(`Check-in "${raw.id}" is damaged.`);
    }
  }
  return [...byId.values()];
}
