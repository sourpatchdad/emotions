// How the words over the wheel fit a phone. The wheel keeps its size and place whatever is picked, so
// everything else takes turns: each way of setting the page gives up one more thing than the last, and
// the first one that fits is used. What a person can do never leaves; what they can only read goes first.

/** The land over the rim with the times of day on it, tall or low. Then only its nearest hills, or only its air. */
export type Land = 'tall' | 'low' | 'hills' | 'air';

export type Fit = {
  /** Room to breathe between the lines. */
  airy: boolean;
  /** A line on what to do next. */
  help: boolean;
  /** What the last word picked means, which holding it says too. */
  meaning: boolean;
  /** A meaning that was asked for, at the size of a sentence. A step smaller when false. */
  large: boolean;
  land: Land;
  /** An offer to look for words that fit a sensation. */
  offer: boolean;
  week: boolean;
  question: boolean;
  /** What is picked stays over a word being read, or over an opened family. The last to go there before the land does. */
  chosen: boolean;
  /** How many of the picked words are shown before "3 more". */
  pills: number;
  /** Only a name or a message and the buttons, with nothing above or under them. The wheel still shows what is picked. */
  bare: boolean;
};

export type Wants = {
  /** A short window starts with the low land. Beside the wheel there is only air. */
  land: Land;
  week: boolean;
  question: boolean;
  /** How many words and notes are picked. */
  picked: number;
  /** Nothing is picked yet, so the question matters more than the times of day. */
  asking: boolean;
  /** Another word is being read, or a family is open. What is picked stands over it. */
  reading?: boolean;
};

/** Every way to set the page, the roomiest first. */
export function waysToFit({ land, week, question, picked, asking, reading = false }: Wants): Fit[] {
  const ways: Fit[] = [{ airy: true, help: true, meaning: true, large: true, land, offer: true, week, question, chosen: true, pills: Infinity, bare: false }];
  const next = (change: Partial<Fit>) => void ways.push({ ...ways[ways.length - 1], ...change });
  next({ airy: false });
  next({ help: false });
  next({ meaning: false });
  next({ large: false });
  // Once a word is picked the question has been answered, and the picture is worth more than asking again.
  if (question && !asking) next({ question: false });
  const over = reading && picked > 0;
  if (over) {
    // The land stays as it is while the wheel turns, so the times of day never come and go under a finger.
    for (let n = picked - 1; n > 0; n--) next({ pills: n });
    next({ chosen: false });
  }
  if (land === 'tall') next({ land: 'low' });
  if (week) next({ week: false });
  next({ offer: false });
  if (land !== 'air') next({ land: 'hills', question: question && !over });
  if (question && !over) next({ question: false });
  for (let n = picked - 1; n > 2 && !over; n--) next({ pills: n });
  if (land !== 'air') next({ land: 'air' });
  for (let n = Math.min(2, picked - 1); n > 0 && !over; n--) next({ pills: n });
  next({ bare: true });
  return ways;
}

/** Looking for the first way that fits: the one being tried, the last known not to fit and the first known to. */
export type Search = { step: number; short: number; enough: number };

export const startSearch = (ways: number): Search => ({ step: 0, short: -1, enough: ways });

/**
 * What to try after measuring, or where to stay. The roomiest way is tried first, and then the rest are
 * halved. Trying each in turn takes over twenty layouts with many words picked, and a few quick picks
 * together then pass the number of layouts React allows in a row, which closes the app.
 */
export function searchOn({ step, short, enough }: Search, fits: boolean, ways: number): Search & { done: boolean; over: boolean } {
  if (fits) enough = Math.min(enough, step);
  else short = Math.max(short, step);
  // Not even the last one fits, so the page scrolls.
  if (short >= ways - 1) return { step: ways - 1, short, enough, done: true, over: true };
  if (enough - short <= 1) return { step: enough, short, enough, done: true, over: false };
  return { step: Math.floor((short + enough) / 2), short, enough, done: false, over: false };
}

/** The words over the wheel keep this much of a phone, before the size of a person's text. */
export function wordsHeight(available: number, fontScale: number): number {
  const larger = Math.max(0, fontScale - 1) * 150;
  if (available < SHORT) return Math.round(available * (available < SHORTEST ? 0.535 : 0.51) + larger);
  return Math.round(356 + Math.max(0, available - 740) * 0.22 + larger);
}

/** Below this the land over the rim is drawn low, and the question a step smaller. */
export const SHORT = 660;
const SHORTEST = 540;
