import { createContext, useContext } from 'react';
import type { Filter } from '../domain/filter';

/** Where a person was when they asked for some check-ins, so the journal can take them back. */
export type CameFrom = 'patterns' | { checkIn: string };

/** What any screen can ask of the app around it. */
export type Shell = {
  openSettings(): void;
  /** Opens one saved check-in, to read, change, share or delete. `edit` starts where it can be changed. */
  openCheckIn(id: string, how?: { edit: boolean }): void;
  /** Goes to the wheel to add a check-in on a day. */
  checkInOn(day: string): void;
  /** Goes to the journal with only these check-ins showing. */
  showInJournal(filter: Filter, from?: CameFrom): void;
  /** Goes to Patterns, as it was left. */
  openPatterns(): void;
  /** Opens sharing, for these check-ins and what they are in words, or for a range the person picks there. */
  share(ids?: readonly string[], what?: string): void;
};

const nowhere = () => undefined;
/** The check-in that stands beside the journal's list on a tablet. */
export const BesideContext = createContext<string | null>(null);

export const ShellContext = createContext<Shell>({
  openSettings: nowhere,
  openCheckIn: nowhere,
  checkInOn: nowhere,
  showInJournal: nowhere,
  openPatterns: nowhere,
  share: nowhere,
});

/** Whether the screen this is on is the one in front. Only a browser needs to know, for its Back button. */
export const InFrontContext = createContext(true);

export const useShell = (): Shell => useContext(ShellContext);
