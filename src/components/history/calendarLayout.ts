// How the calendar fits a phone. Pure numbers, so every width can be tested.
import { space } from '../../theme';

/** The widest a reading column gets on tablets and in landscape. */
export const COLUMN_MAX = 560;
const TILE_MAX = 68;
/** Below this window height (a phone on its side) rows stay at the touch minimum. */
const SHORT_WINDOW = 480;

export type CalendarLayout = {
  /** Width of the text column. */
  column: number;
  /** How far the seven columns reach into the page gutter on each side. */
  bleed: number;
  /** Width of one day, edge to edge. */
  cell: number;
  /** Height of one day in the month grid. */
  tile: number;
};

/**
 * Seven days across a narrow phone are tighter than a thumb, so the grid borrows
 * from the page gutter until each day reaches the touch minimum. On wider phones
 * the month's rows grow with the columns.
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
  const tile =
    windowHeight < SHORT_WINDOW ? minTarget : Math.round(Math.min(TILE_MAX, Math.max(minTarget, cell * 1.1)));
  return { column, bleed, cell, tile };
}
