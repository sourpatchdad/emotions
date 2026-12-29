// What each page explains. The words are in the locale files under `help`, so nothing leaves the phone.

export type HelpPage = 'checkIn' | 'history' | 'moments' | 'share';

/** `steps` point at a part of the page, in order. `asks` are the questions behind the question button. */
export const HELP: Record<HelpPage, { steps: readonly string[]; asks: readonly string[] }> = {
  checkIn: { steps: ['wheel', 'hold', 'when', 'week'], asks: ['pick', 'meaning', 'several', 'skies', 'circles', 'details'] },
  history: { steps: ['calendar', 'view', 'gear'], asks: ['colors', 'past', 'edit', 'share', 'settings'] },
  moments: { steps: ['search', 'show'], asks: ['find', 'show', 'body', 'starred', 'numbers'] },
  share: { steps: ['choices', 'preview', 'send'], asks: ['dates', 'feelings', 'kinds', 'who'] },
};

/** The parts of the page a step points at, where its name is not the part's own. */
export const POINTS_AT: Record<string, string> = { hold: 'wheel' };

/** A part that scrolls under another one. The light stops where that one begins. */
export const ENDS_AT: Record<string, string> = { preview: 'send' };
