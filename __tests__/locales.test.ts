import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { en, es } from '../src/i18n/locales';

type Tree = { [key: string]: string | Tree };
const flat = (tree: Tree, at = ''): Map<string, string> =>
  new Map(Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [[at + k, v] as const] : [...flat(v, `${at}${k}.`)])));

const words = { en: flat(en), es: flat(es) };
const source = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? source(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [readFileSync(join(dir, f.name), 'utf8')] : [],
  );
const code = source(join(__dirname, '..', 'src')).join('\n');

it('has every string in both languages', () => {
  expect([...words.es.keys()].sort()).toEqual([...words.en.keys()].sort());
});

it('fills the same blanks in both languages', () => {
  const blanks = (text = '') => [...text.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort();
  for (const [key, text] of words.en) expect([key, blanks(words.es.get(key))]).toEqual([key, blanks(text)]);
});

it('has a string for every key the app asks for', () => {
  const asked = [...code.matchAll(/\bt\(\s*'([\w.]+)'/g)].map((m) => m[1]);
  expect(asked.length).toBeGreaterThan(50);
  const known = (key: string) => words.en.has(key) || words.en.has(`${key}_one`);
  expect(asked.filter((key) => !known(key))).toEqual([]);
});

it('keeps no string that nothing asks for', () => {
  const quoted = new Set([...code.matchAll(/['"`]([\w.]+\.[\w.]+)['"`]/g)].map((m) => m[1]));
  // Keys built from parts, such as `filter.${part}`.
  const built = [...code.matchAll(/`([\w.]*\w\.[\w.]*)\$\{/g)].map((m) => m[1]);
  const unused = [...words.en.keys()].filter((key) => {
    const base = key.replace(/_(one|other)$/, '');
    return !quoted.has(base) && !built.some((start) => key.startsWith(start));
  });
  expect(unused).toEqual([]);
});

it.each(['en', 'es'] as const)('is written plainly in %s: no exclamation points, long dashes or emoji', (lang) => {
  const loud = [...words[lang]].filter(([, text]) => /[!¡\u2013\u2014]|\p{Extended_Pictographic}/u.test(text));
  expect(loud).toEqual([]);
});
