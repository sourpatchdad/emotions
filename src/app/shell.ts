import { createContext, useContext } from 'react';
import type { Filter } from '../domain/filter';

/** What any screen can ask of the app around it. */
export type Shell = {
  openSettings(): void;
  /** Opens one saved check-in, to read, change, share or delete. */
  openCheckIn(id: string): void;
  /** Goes to the wheel to add a check-in on a day. */
  checkInOn(day: string): void;
  /** Goes to the journal with only these check-ins showing. */
  showInJournal(filter: Filter): void;
  /** Opens sharing, for these check-ins or for a range the person picks there. */
  share(ids?: readonly string[]): void;
};

const nowhere = () => undefined;
export const ShellContext = createContext<Shell>({
  openSettings: nowhere,
  openCheckIn: nowhere,
  checkInOn: nowhere,
  showInJournal: nowhere,
  share: nowhere,
});

export const useShell = (): Shell => useContext(ShellContext);
