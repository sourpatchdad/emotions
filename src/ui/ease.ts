import { useState } from 'react';
import { Easing } from 'react-native';
import { isBlending } from './blend';

const CURVE = [0.35, 0.1, 0.2, 1] as const;

/** Starts gently and slows into place, so no single frame covers much of the way. */
export const EASE = Easing.bezier(...CURVE);
/** The same, as a browser says it. */
export const EASE_CSS = `cubic-bezier(${CURVE.join()})`;

/** How long a height takes to go to the next one. */
export const GLIDE = 400;
/** How long something else takes to fade in where the last thing was. */
export const FADE = 320;

const SOFT = [0.4, 0, 0.4, 1] as const;
/** For one whole page melting into another: as gentle at the end as at the start. */
export const MELT_EASE = Easing.bezier(...SOFT);
export const MELT_CSS = `cubic-bezier(${SOFT.join()})`;
export const MELT = 440;

/** What is on show, and since when. */
export type Turn = { key: string; at: number };

/** Another turn each time `key` changes. Everything given the turn fades in again, and so does what arrives a moment later. */
export function useTurn(key: string): Turn {
  const [turn, setTurn] = useState<Turn>({ key, at: -Infinity });
  if (turn.key === key) return turn;
  const next = { key, at: isBlending() ? -Infinity : performance.now() };
  setTurn(next);
  return next;
}

/** Whether something that is drawn only now belongs to a turn that just began. A row that scrolls into view later does not. */
export const isFresh = (turn: Turn | undefined): boolean => !!turn && performance.now() - turn.at < 700;
