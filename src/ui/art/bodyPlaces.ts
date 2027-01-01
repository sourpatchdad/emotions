// Where things are on the drawing of the body, in numbers, for a layout that draws nothing itself.

/** A place on the drawing that something can be felt at. */
export type Place = 'brow' | 'eyes' | 'face' | 'jaw' | 'throat' | 'arms' | 'breath' | 'chest' | 'stomach' | 'hands';

/** How tall and wide it is drawn, and how many points one unit of the drawing takes. Any smaller, and a finger has no room for each place on it. */
export const BODY = { width: 153, height: 187, scale: 0.85, left: 10, top: 2 };
/** Beside more words it goes on a little below its own height and fades there. It never grows with them: a longer trunk is no longer a person. */
export const BODY_TALL = BODY.height + 40;

/** The end of a line on the drawing, in its own units. */
const AT: Record<Place, { x: number; y: number }> = {
  brow: { x: 119, y: 29 },
  eyes: { x: 123, y: 44 },
  face: { x: 121, y: 55 },
  jaw: { x: 112, y: 66 },
  throat: { x: 111, y: 88 },
  arms: { x: 141, y: 104 },
  breath: { x: 132, y: 121 },
  chest: { x: 134, y: 149 },
  stomach: { x: 128, y: 190 },
  hands: { x: 172, y: 206 },
};

/** The same in points from the top left of the body. */
export const lineFrom = (place: Place) => ({ x: (AT[place].x - BODY.left) * BODY.scale, y: (AT[place].y - BODY.top) * BODY.scale });
