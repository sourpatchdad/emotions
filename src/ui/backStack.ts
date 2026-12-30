// What the browser's Back button does, kept apart from the browser so it can be tested.
//
// Everything that can be left (a page over the page, an opened family, a borrowed view of the
// journal, a tab one came from) is a layer, and the browser's history holds one entry for each. Back
// goes one entry down and leaves the layer on top. With no layer left, Back leaves the app, as it
// does on any other site.

/** What covers what. A page covers the screen it was opened from, and a screen belongs to a tab. */
export type Level = 'tab' | 'screen' | 'page';
const LEVELS: readonly Level[] = ['tab', 'screen', 'page'];

export type Layer = { level: Level; leave: () => void };

type Browser = {
  /** How deep the entry on show is. Null for one that is not ours. */
  depth: () => number | null;
  push: (depth: number) => void;
  replace: (depth: number) => void;
  go: (steps: number) => void;
};

/** Long enough for React to take a layer away after it was asked to. */
const SETTLE = 60;
/** A browser that does not answer in this time is not going to. */
const LOST = 1500;

export function createBackStack(browser: Browser) {
  let layers: Layer[] = [];
  /** The entry on show, and the furthest one that is still ahead or on show. */
  let depth = browser.depth() ?? 0;
  let furthest = depth;
  /** Where the browser was sent and has not arrived yet. */
  let going: number | null = null;
  let lost: ReturnType<typeof setTimeout> | undefined;
  let planned: ReturnType<typeof setTimeout> | undefined;
  /** True while a press of Back is being answered, and how many more were pressed meanwhile. */
  let leaving = false;
  let owed = 0;

  function goTo(to: number) {
    going = to;
    clearTimeout(lost);
    lost = setTimeout(() => {
      // The entries are gone, such as in a copied tab. Count again from here.
      going = null;
      depth = furthest = 0;
      browser.replace(0);
      follow();
    }, LOST);
    browser.go(to - depth);
  }

  /** Brings the history to as many entries as there are layers. */
  function follow() {
    if (going !== null || leaving) return;
    const want = layers.length;
    // An entry that is still ahead is used again. A new one, made without a tap, could be skipped by the browser.
    const reach = Math.min(want, furthest);
    if (reach !== depth) return goTo(reach);
    while (depth < want) browser.push(++depth);
    furthest = Math.max(furthest, depth);
  }

  /** Several layers can come and go at once. Only what is left of them counts. */
  function plan() {
    clearTimeout(planned);
    planned = setTimeout(follow, 0);
  }

  function leave() {
    const top = layers.at(-1);
    if (owed === 0 || !top) {
      leaving = false;
      owed = 0;
      return follow();
    }
    leaving = true;
    top.leave();
    setTimeout(() => {
      // It stayed, because the person wants to keep what is on it. So does everything under it.
      owed = layers.includes(top) ? 0 : owed - 1;
      leave();
    }, SETTLE);
  }

  return {
    /** Adds something that can be left. Returns how to take it away. */
    add(layer: Layer): () => void {
      const rank = LEVELS.indexOf(layer.level);
      const at = layers.findIndex((other) => LEVELS.indexOf(other.level) > rank);
      layers = at < 0 ? [...layers, layer] : [...layers.slice(0, at), layer, ...layers.slice(at)];
      plan();
      return () => {
        layers = layers.filter((other) => other !== layer);
        plan();
      };
    },
    /** The browser shows another entry of this page. */
    moved() {
      const from = depth;
      depth = browser.depth() ?? 0;
      furthest = Math.max(furthest, depth);
      if (going === depth) {
        going = null;
        clearTimeout(lost);
        return follow();
      }
      going = null;
      clearTimeout(lost);
      // Forward has nothing to open again, so `follow` comes back from it.
      owed += Math.max(0, from - depth);
      if (!leaving) leave();
    },
    /** After a reload the entries are there and the layers are not. */
    start: plan,
  };
}
