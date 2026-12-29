/** What a web page can tell about the phone it is on. Sizes in points. */
export type WebPhone = {
  userAgent: string;
  /** Opened from its home screen icon, without the browser's bars. */
  standalone: boolean;
  screenHeight: number;
  windowWidth: number;
  windowHeight: number;
};

/** Phones with a notch or a Dynamic Island start here; shorter ones have a Home button. */
const TALL = 812;
const HOME_BUTTON_TOP = 20;
/** Clears every Dynamic Island and notch but the iPhone Air's, which sits lower. */
const ISLAND_TOP = 62;
const AIR_HEIGHT = 912;
const AIR_TOP = 68;

/**
 * The space to keep free at the top. Some versions of iOS tell an app on the home screen that
 * nothing covers its top edge while the clock and the Dynamic Island do. A window as tall as the
 * screen gives that away: it has to reach under them. A shorter one already starts below.
 */
export function topEdge(reported: number, phone: WebPhone): number {
  if (reported > 0 || !phone.standalone || !/iPhone/.test(phone.userAgent)) return reported;
  if (phone.windowWidth > phone.windowHeight || phone.windowHeight < phone.screenHeight - 1) return reported;
  if (phone.screenHeight < TALL) return HOME_BUTTON_TOP;
  return phone.screenHeight === AIR_HEIGHT ? AIR_TOP : ISLAND_TOP;
}

/** An iPhone with a notch or a Dynamic Island reports at least this much. */
const CAMERA_TOP = 44;
/** iOS leaves about 11 points under the island. Titles need 3. */
const SPARE = 8;

/** The top edge with the spare room under an iPhone's camera taken back, so titles sit close to it. */
export function closeTop(top: number): number {
  return top >= CAMERA_TOP ? top - SPARE : top;
}
