import { AxeBuilder } from '@axe-core/playwright';
import { FAMILIES, feelingsIn, nameOf } from '../src/domain/vocabulary';
import { expect, test } from './app';
import type { Row } from './diary';

// Every feeling there is, all in one month, and a day felt in two places at once.
const FEELINGS = FAMILIES.flatMap((f) => feelingsIn(f.id).map((x) => x.id));
const ROWS: Row[] = [
  [0, 9, ['fear.anxious'], ['body.tight-jaw', 'body.tight-chest', 'body.trembling'], '', '', ''],
  ...Array.from({ length: Math.ceil(FEELINGS.length / 5) }, (_, i): Row => [i + 1, 12, FEELINGS.slice(i * 5, i * 5 + 5), ['body.slow-breathing', 'body.shallow-breathing', 'body.heavy-limbs', 'body.tight-stomach'], '', '', '']),
];

const WORDS = {
  en: { locale: 'en-US', patterns: 'Patterns', journal: 'Journal', calendar: 'Calendar', today: /October 22, 1 check-in/ },
  es: { locale: 'es-MX', patterns: 'Patrones', journal: 'Diario', calendar: 'Calendario', today: /22 de octubre, 1 registro/ },
} as const;

/** Everything a finger can land on that is smaller than 44 points, and every name that is not there in full. */
const look = () => {
  const small: string[] = [];
  const cut: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('[role=button], [role=tab]')) {
    const box = el.getBoundingClientRect();
    if (!box.width || el.closest('[aria-hidden=true]') || getComputedStyle(el).visibility === 'hidden') continue;
    const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 40);
    // A target may reach past what is drawn, through a clear layer inside it.
    const boxes = [box, ...[...el.children].filter((c) => !c.textContent && getComputedStyle(c).position === 'absolute').map((c) => c.getBoundingClientRect())];
    const width = Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
    const height = Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.top));
    if (width < 43.9 || height < 43.9) small.push(`${name} ${width.toFixed(1)} by ${height.toFixed(1)}`);
    for (const text of el.querySelectorAll<HTMLElement>('[dir=auto]')) if (text.scrollWidth > text.clientWidth + 1) cut.push(text.textContent ?? '');
  }
  return { small, cut, sideways: document.documentElement.scrollWidth - innerWidth };
};
const GOOD = { small: [], cut: [], sideways: 0 };

for (const lang of ['en', 'es'] as const) {
  const words = WORDS[lang];
  test.describe(words.patterns, () => {
    test.use({ locale: words.locale });
    for (const [width, height] of [[320, 568], [360, 640], [390, 844]] as const) {
      test(`has room for a finger and every name in full, ${width} wide`, async ({ app }) => {
        await app.page.setViewportSize({ width, height });
        await app.open({ diary: ROWS });
        await app.go(words.patterns);
        for (const id of FEELINGS) await expect.soft(app.button(nameOf(id, lang))).toHaveText(nameOf(id, lang));
        expect.soft(await app.page.evaluate(look)).toEqual(GOOD);
        await app.press(words.today);
        expect.soft(await app.page.evaluate(look)).toEqual(GOOD);
        await app.press(nameOf('fear.anxious', lang));
        // The month is said in full where only "Oct" fits. The rule left out compares letters, as in everywhere.spec.ts.
        const { violations } = await new AxeBuilder({ page: app.page }).disableRules('label-content-name-mismatch').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect.soft(violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html.slice(0, 200)).join(' | ')}`)).toEqual([]);
        await app.go(words.journal);
        await app.press(words.calendar);
        expect.soft(await app.page.evaluate(look)).toEqual(GOOD);
      });
    }

    test('keeps every name when only the text is larger', async ({ app }) => {
      await app.page.setViewportSize({ width: 320, height: 568 });
      await app.open({ diary: ROWS });
      await app.go(words.patterns);
      await app.page.evaluate(() => {
        const all = [...document.querySelectorAll<HTMLElement>('[dir=auto]')].map((el) => [el, getComputedStyle(el)] as const).map(([el, s]) => [el, parseFloat(s.fontSize), parseFloat(s.lineHeight)] as const);
        for (const [el, size, line] of all) Object.assign(el.style, { fontSize: `${size * 1.5}px`, lineHeight: `${line * 1.5}px` });
      });
      const { small, cut } = await app.page.evaluate(look);
      expect({ small, cut: cut.filter((name) => FEELINGS.some((id) => nameOf(id, lang) === name)) }).toEqual({ small: [], cut: [] });
    });
  });
}

test('a day says what was felt at each place, beside that place', async ({ app }) => {
  await app.open({ diary: ROWS });
  await app.go('Patterns');
  await app.press(WORDS.en.today);
  const at = async (name: string) => (await app.text(name).boundingBox())!.y;
  expect(await at('Tight jaw')).toBeLessThan(await at('Tight chest'));
  expect(await at('Tight chest')).toBeLessThan(await at('Trembling'));
  await app.press(/^Chest\./);
  await expect(app.text('Tight chest')).toBeVisible();
  await expect(app.text('Tight jaw')).toBeHidden();
});
