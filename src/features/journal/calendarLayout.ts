// How the calendar fits a phone. Pure numbers, so every width can be tested.
import { space } from '../../theme';

/** The widest a reading column gets on tablets and in landscape. */
export const COLUMN_MAX = 560;
/** Below this window height (a phone on its side) rows stay at the touch minimum. */
const SHORT_WINDOW = 480;

export type CalendarLayout = {
  /** Width of the text column. */
  column: number;
  /** How far the seven columns reach into the page gutter on each side. */
  bleed: number;
  /** Width of one day, edge to edge. */
  cell: number;
  /** Height of one day in the month grid; the same as `cell`, so days are square. */
  tile: number;
};

/**
 * Seven days across a narrow phone are tighter than a thumb, so the grid borrows
 * from the page gutter until each day reaches the touch minimum. The month's days
 * are square at every width, except on a phone on its side, where rows stay short.
 */
export function calendarLayout(
  windowWidth: number,
  windowHeight: number,
  sideInsets: number,
  minTarget: number,
): CalendarLayout {
  const column = Math.min(COLUMN_MAX, windowWidth - sideInsets - space.lg * 2);
  const bleed = Math.min(space.lg, Math.max(0, Math.ceil((minTarget * 7 - column) / 2)));
  const cell = (column + bleed * 2) / 7;
  const tile = windowHeight < SHORT_WINDOW ? minTarget : cell;
  return { column, bleed, cell, tile };
}
