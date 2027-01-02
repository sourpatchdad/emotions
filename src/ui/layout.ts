import { useWindowDimensions } from 'react-native';

/** From this width on, the tabs stand on the left and a page can use two columns. */
export const WIDE_WINDOW = 900;
/** Below this a phone's browser is zoomed in, to about twice the size. No phone itself is this narrow. */
export const ZOOMED = 260;
/** The tabs along the left of a wide window. */
export const RAIL = 112;
/** The tab bar along the bottom, without the home indicator. */
export const TAB_BAR = 49;
/** Lists and forms stay this narrow, so a line is easy to read. */
export const COLUMN = 620;

export function useFrame() {
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE_WINDOW;
  return { width: wide ? width - RAIL : width, height, wide, tabBar: wide ? 0 : TAB_BAR };
}
