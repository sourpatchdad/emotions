/** Makes a change that redraws much of a page. In a browser the old view fades into the new one; a phone moves each part on its own. */
export const blend = (change: () => void): void => change();

/** For a part of the page that leaves before what takes its place comes, or that stays put. Each name belongs to one part. */
export const part = (_name: 'list' | 'strip'): object | null => null;

/** True while a change is drawn that the browser blends as a whole, so nothing on the page moves by itself too. */
export const isBlending = (): boolean => false;
