/** What a web page can tell about the phone it is on. Sizes in points. */
export type WebPhone = {
  userAgent: string;
  /** Opened from its home screen icon, without the browser's bars. */
  standalone: boolean;
  screenWidth: number;
  screenHeight: number;
  windowWidth: number;
  windowHeight: number;
};

/** Screens this much taller than wide have a notch or a Dynamic Island; the rest have a Home button. */
const TALL = 2;
const HOME_BUTTON_TOP = 20;
/** The least a phone with a notch reports. */
const NOTCH_TOP = 44;
/** Clears every Dynamic Island and notch but the iPhone Air's, which sits lower. */
const ISLAND_TOP = 62;
const AIR_HEIGHT = 912;
const AIR_TOP = 68;

/**
 * The space to keep free at the top. Some versions of iOS tell an app on the home screen that
 * nothing covers its top edge while the clock and the Dynamic Island do. A window as tall as the
 * screen gives that away: it has to reach under them. A shorter one already starts below, and more
 * room would leave a gap as tall as the clock's strip.
 */
export function topEdge(reported: number, phone: WebPhone): number {
  if (!phone.standalone || !/iPhone/.test(phone.userAgent) || phone.windowWidth > phone.windowHeight) return reported;
  if (phone.windowHeight < phone.screenHeight - 1) return reported;
  if (phone.screenHeight < phone.screenWidth * TALL) return Math.max(reported, HOME_BUTTON_TOP);
  if (reported >= NOTCH_TOP) return reported;
  return phone.screenHeight === AIR_HEIGHT ? AIR_TOP : ISLAND_TOP;
}
