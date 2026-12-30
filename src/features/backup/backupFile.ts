// The file behind "Save a copy" and "Restore a copy": every check-in as plain JSON. The
// person keeps the file wherever they choose; the app sends it nowhere.
import { normalizeCheckIn } from '../../storage/repository';
import type { CheckIn } from '../../storage/types';

const APP = 'feelings-wheel';
const VERSION = 1;

/** Thrown when a file is not a copy this version can read. */
export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

export function serializeBackup(checkIns: readonly CheckIn[], now: Date): string {
  return JSON.stringify({ app: APP, version: VERSION, savedAt: now.toISOString(), checkIns }, null, 2);
}

/** Reads a copy. Every check-in must be whole, so a damaged file changes nothing. */
export function parseBackup(text: string): CheckIn[] {
  let file: { app?: unknown; version?: unknown; checkIns?: unknown } | null;
  try {
    // Some editors put a byte order mark at the start of a file they save.
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new BackupFormatError('Not JSON.');
  }
  if (file?.app !== APP || file.version !== VERSION || !Array.isArray(file.checkIns)) {
    throw new BackupFormatError('Not a copy of check-ins.');
  }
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
