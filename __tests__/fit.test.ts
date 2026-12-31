import { searchOn, startSearch, waysToFit, wordsHeight, type Fit, type Wants } from '../src/features/checkin/fit';

const wants = (over: Partial<Wants> = {}): Wants => ({ land: 'tall', week: false, question: true, picked: 3, asking: false, ...over });
/** The first way that goes without something. */
const gone = (ways: Fit[], without: (fit: Fit) => boolean) => ways.findIndex(without);

describe('waysToFit', () => {
  it('starts with everything', () => {
    expect(waysToFit(wants({ week: true }))[0]).toEqual({ airy: true, help: true, meaning: true, large: true, land: 'tall', offer: true, week: true, question: true, chosen: true, pills: Infinity, bare: false });
  });

  it('gives up what can only be read before the picture, and the picture before any word that was picked', () => {
    const ways = waysToFit(wants());
    const order = [gone(ways, (w) => !w.help), gone(ways, (w) => !w.meaning), gone(ways, (w) => !w.question), gone(ways, (w) => w.land === 'low'), gone(ways, (w) => w.pills < Infinity), gone(ways, (w) => w.bare)];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order).not.toContain(-1);
  });

  it('keeps the question for as long as it is waiting for an answer', () => {
    const ways = waysToFit(wants({ picked: 0, asking: true, week: true }));
    expect(gone(ways, (w) => !w.week)).toBeLessThan(gone(ways, (w) => !w.question));
  });

  it('never hides the last picked word behind a number', () => {
    for (const picked of [0, 1, 2, 7, 12]) expect(Math.min(...waysToFit(wants({ picked })).map((w) => w.pills))).toBeGreaterThan(0);
  });

  it('keeps what is picked over a word being read, and the land as it is, for as long as it can', () => {
    const ways = waysToFit(wants({ picked: 5, reading: true, question: false }));
    const order = [gone(ways, (w) => !w.large), gone(ways, (w) => w.pills < Infinity), gone(ways, (w) => !w.chosen), gone(ways, (w) => w.land === 'low'), gone(ways, (w) => w.bare)];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order).not.toContain(-1);
    // Nothing that went comes back.
    ways.slice(1).forEach((w, i) => expect([ways[i].chosen || !w.chosen, w.pills <= ways[i].pills, ways[i].question || !w.question]).toEqual([true, true, true]));
  });

  it('draws no land beside the wheel', () => {
    expect(waysToFit(wants({ land: 'air' })).every((w) => w.land === 'air')).toBe(true);
  });
});

describe('searchOn', () => {
  /** Looks for the first way that fits when every one from `first` on does. */
  function find(ways: number, first: number) {
    let at = { ...startSearch(ways), done: false, over: false };
    let tries = 0;
    while (!at.done) {
      tries++;
      at = searchOn(at, at.step >= first, ways);
    }
    return { step: at.step, over: at.over, tries };
  }
  const most = waysToFit(wants({ week: true, picked: 12 })).length;

  it('finds the first way that fits, and says so when none does', () => {
    for (let ways = 1; ways <= most; ways++) {
      for (let first = 0; first < ways; first++) expect(find(ways, first)).toMatchObject({ step: first, over: false });
      expect(find(ways, ways)).toMatchObject({ step: ways - 1, over: true });
    }
  });

  it('stays far under the fifty layouts in a row that React allows, even when quick picks start it again and again', () => {
    for (let first = 0; first <= most; first++) expect(find(most, first).tries).toBeLessThanOrEqual(6);
  });
});

describe('wordsHeight', () => {
  it('leaves the wheel its half of any phone, and more words more room when text is larger', () => {
    for (let available = 400; available < 950; available += 10) {
      expect(wordsHeight(available, 1) / available).toBeLessThan(0.56);
      expect(wordsHeight(available, 1.3)).toBeGreaterThan(wordsHeight(available, 1));
    }
  });
});
