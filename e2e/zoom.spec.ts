import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type App } from './app';

// A phone's browser zoomed in to 200 percent leaves half its width: 195 points of 390, and 180 of 360.
const WORDS = {
  en: { locale: 'en-US', journal: 'Journal', patterns: 'Patterns', settings: 'Settings', help: 'How it works', filter: 'Filter', share: 'Share this check-in', shareAll: 'Share check-ins', edit: 'Edit', unsure: "I'm not sure", note: 'Add a note', feeling: 'Anxious', month: /^October\./, all: 'All time', calendar: 'Calendar', word: 'Grateful' },
  es: { locale: 'es-MX', journal: 'Diario', patterns: 'Patrones', settings: 'Configuración', help: 'Cómo funciona', filter: 'Filtrar', share: 'Compartir este registro', shareAll: 'Compartir registros', edit: 'Editar', unsure: 'No lo tengo claro', note: 'Agregar una nota', feeling: 'Ansiedad', month: /^Octubre\./, all: 'Todo', calendar: 'Calendario', word: 'Gratitud' },
} as const;
type Words = (typeof WORDS)[keyof typeof WORDS];

const openEntry = async (app: App, w: Words) => (await app.go(w.journal), await app.press(/Called Mom/));
/** Each page, how to come to it, and what each dialog on it is called. */
const PAGES: [string, (app: App, w: Words) => Promise<void>, ((w: Words) => string[])?][] = [
  ['check in', async () => undefined],
  ['not sure', (app, w) => app.press(w.unsure), () => ['']],
  ['a note', async (app, w) => (await app.word(w.word), await app.press(w.note)), (w) => [w.word]],
  ['journal', (app, w) => app.go(w.journal)],
  ['calendar', async (app, w) => (await app.go(w.journal), await app.press(w.calendar))],
  ['filter', async (app, w) => (await app.go(w.journal), await app.press(w.filter)), () => ['']],
  ['one check-in', openEntry, (w) => [w.word]],
  ['changing it', async (app, w) => (await openEntry(app, w), await app.press(w.edit)), (w) => [w.word]],
  ['sharing it', async (app, w) => (await openEntry(app, w), await app.press(w.share)), (w) => [w.word, w.share]],
  ['sharing many', async (app, w) => (await app.go(w.journal), await app.press(w.shareAll)), () => ['']],
  ['patterns', (app, w) => app.go(w.patterns)],
  ['a feeling in patterns', async (app, w) => (await app.go(w.patterns), await app.press(w.feeling))],
  ['every month in patterns', async (app, w) => (await app.go(w.patterns), await app.press(w.month), await app.press(w.all))],
  ['settings', (app, w) => app.press(w.settings), (w) => [w.settings]],
  ['how it works', async (app, w) => (await app.press(w.settings), await app.press(w.help)), (w) => [w.settings, w.help]],
];

/** What reaches past the page, and what a page can be pushed sideways to see. */
const beyond = () => {
  const off: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('[dir=auto], [role=button], [role=radio], [role=checkbox], [role=tab], input, textarea')) {
    const box = el.getBoundingClientRect();
    if (!box.width || el.closest('[aria-hidden=true], svg') || getComputedStyle(el).visibility === 'hidden') continue;
    if (box.left < -0.5 || box.right > innerWidth + 0.5) off.push(`${(el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 40)} ${box.left.toFixed(0)} to ${box.right.toFixed(0)}`);
  }
  // One word that takes two lines was broken in the middle.
  for (const el of document.querySelectorAll<HTMLElement>('[role=heading], [dir=auto]')) {
    const text = el.firstChild;
    if (text?.nodeType !== Node.TEXT_NODE || el.closest('[aria-hidden=true], svg')) continue;
    for (const { 0: word, index } of (text.textContent ?? '').matchAll(/[\p{L}\p{M}]+/gu)) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) off.push(`${word} is broken`);
    }
  }
  for (const el of document.querySelectorAll('*')) if (/auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1) off.push(`sideways by ${el.scrollWidth - el.clientWidth}`);
  return off;
};

for (const lang of ['en', 'es'] as const) {
  const words = WORDS[lang];
  test.describe(lang, () => {
    test.use({ locale: words.locale });
    for (const width of [195, 180]) {
      test(`nothing is past the edge with half of ${width * 2} points`, async ({ app }) => {
        test.setTimeout(60_000);
        for (const [name, visit] of PAGES) {
          await app.page.setViewportSize({ width: 390, height: 844 });
          await app.open({ diary: true });
          await visit(app, words);
          await app.page.setViewportSize({ width, height: 422 });
          await expect.soft.poll(() => app.page.evaluate(beyond), { message: name, timeout: 3000 }).toEqual([]);
        }
      });
    }

    test('every page over the page has a name', async ({ app }) => {
      test.setTimeout(60_000);
      for (const [name, visit, names] of PAGES) {
        if (!names) continue;
        await app.open({ diary: true });
        await visit(app, words);
        const said = await app.page.locator('[aria-modal=true]').evaluateAll((all) => all.map((el) => [el.getAttribute('role'), el.getAttribute('aria-label')]));
        const called = names(words);
        // Where the words may change, the page is called what its heading says.
        const heading = called.includes('') ? await app.page.getByRole('dialog').last().getByRole('heading').first().textContent() : null;
        expect.soft(said, name).toEqual(called.map((n) => ['dialog', n || heading]));
        const { violations } = await new AxeBuilder({ page: app.page }).withRules(['aria-dialog-name', 'aria-allowed-attr', 'aria-required-attr']).analyze();
        expect.soft(violations.map((v) => `${name}: ${v.id}`)).toEqual([]);
      }
    });
  });
}
