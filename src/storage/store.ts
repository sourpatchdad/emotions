import type { CheckIn, CheckInUpdate, NewCheckIn } from '../domain/checkIn';

/**
 * Where check-ins are kept on this device. Phones use SQLite (`sqlite/`), the web build uses the
 * browser's IndexedDB (`indexeddb/`). `__tests__/stores.test.ts` holds both to the same behavior.
 * Every method finishes only once the change is really stored, and changes all of it or none.
 */
export interface CheckInStore {
  /** Every check-in, newest first. */
  list(): Promise<CheckIn[]>;
  save(input: NewCheckIn): Promise<CheckIn>;
  /**
   * Throws CheckInNotFoundError when it is no longer here. Given `seen`, the check-in as the person saw
   * it, throws CheckInChangedError rather than replace something saved after that.
   */
  update(id: string, changes: CheckInUpdate, seen?: CheckIn): Promise<CheckIn>;
  /** Removing one that is already gone is not an error. */
  remove(id: string): Promise<void>;
  /**
   * Adds the check-ins from a backup that are not here yet and says how many it added. One that is
   * already here keeps its own words.
   */
  restore(copy: readonly CheckIn[]): Promise<number>;
  /** Takes in what is kept somewhere else on this device and not in the list yet. */
  catchUp?(): Promise<void>;
  /** Calls back when another tab changes something. Returns a way to stop. */
  watch?(changed: () => void): () => void;
}

/** Thrown when an update names a check-in that is no longer on the device. */
export class CheckInNotFoundError extends Error {
  constructor(id: string) {
    super(`No check-in with id "${id}".`);
    this.name = 'CheckInNotFoundError';
  }
}

/** Thrown when a change would replace something newer that the person has not seen. */
export class CheckInChangedError extends Error {
  constructor(id: string) {
    super(`The check-in "${id}" was changed somewhere else.`);
    this.name = 'CheckInChangedError';
  }
}

/** The browser or the phone gives the app nowhere to keep anything. */
export class StorageBlockedError extends Error {
  constructor(
    cause?: unknown,
    /** Check-ins from an earlier version are still in this browser, untouched. */
    readonly earlierHere = false,
  ) {
    super('Storage is not available.', { cause });
    this.name = 'StorageBlockedError';
  }
}

/** Something is kept here but cannot be read. It is left alone, never replaced. */
export class StorageUnreadableError extends Error {
  constructor(cause?: unknown) {
    super('The saved check-ins cannot be read.', { cause });
    this.name = 'StorageUnreadableError';
  }
}
