import { useWindowDimensions } from 'react-native';

/** From this width on, the tabs stand on the left and a page can use two columns. */
export const WIDE_WINDOW = 900;
/** The narrowest tablet held upright that stands its tabs on the left. */
const TABLET = 820;
/** How wide a tablet is at least, for letters of the usual size, to show two things side by side. */
const ROOMY = 700;
/** Below this a phone's browser is zoomed in, to about twice the size. No phone itself is this narrow. */
export const ZOOMED = 260;
/** The tabs along the left of a wide window. */
export const RAIL = 112;
/** The tab bar along the bottom, without the home indicator. */
export const TAB_BAR = 49;
/** Lists and forms stay this narrow, so a line is easy to read. */
export const COLUMN = 620;

export function useFrame() {
  const { width, height, fontScale } = useWindowDimensions();
  // In large letters two things side by side would each be too narrow to read.
  const roomy = width / Math.max(1, fontScale) >= ROOMY;
  const wide = width >= WIDE_WINDOW || (roomy && width >= TABLET && height >= WIDE_WINDOW);
  /** A tablet: as wide, and with the height for two things to stand one over the other. */
  const tablet = wide && roomy && height >= 700;
  const tall = tablet && height > width;
  const inside = wide ? width - RAIL : width;
  /** How wide the journal's list is there, with a check-in or the month beside it. */
  const list = Math.min(468, Math.round(inside * (tall ? 0.43 : 0.45)));
  return { tablet, tall, list, width: inside, height, wide, tabBar: wide ? 0 : TAB_BAR };
}
