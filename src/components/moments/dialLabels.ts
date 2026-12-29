import { textWidth } from '../../../components/wheelLabels';

/** The hub, as a share of the radius. */
export const HUB = 0.44;
/** Where a word across its wedge sits: toward the rim, where a wedge is widest. */
export const WORD = 0.75;
const LABEL = 16;
const LABEL_MIN = 11;
/** The wheel's labels stop growing with the phone's text size here, and so do these. */
const MAX_SCALE = 1.3;
/** Paper left free at both ends of a word. */
const ACROSS_PAD = 6;
const ALONG_PAD = 10;

export type DialLabels = {
  size: number;
  /** Along the radius, from the hub to the rim, when the words would be too small across. */
  along: boolean;
};

/**
 * One size and one direction for every word on the half dial. The words lie across their wedges
 * until the longest would shrink well below the size the person reads at; then they all turn to
 * run from the hub to the rim, where there is more room.
 */
export function dialLabels(names: string[], radius: number, span: number, fontScale: number): DialLabels {
  const widest = Math.max(...names.map((n) => textWidth(n, 1, true)));
  const wanted = LABEL * Math.min(fontScale, MAX_SCALE);
  const across = (2 * radius * WORD * Math.sin((span * Math.PI) / 360) - ACROSS_PAD) / widest;
  const along = (radius * (1 - HUB) - ALONG_PAD) / widest;
  const turned = across < wanted * 0.85 && along > across;
  return { size: Math.max(LABEL_MIN, Math.min(wanted, turned ? along : across)), along: turned };
}
