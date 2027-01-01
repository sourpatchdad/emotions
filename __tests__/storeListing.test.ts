import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FEELINGS, SENSATIONS } from '../src/domain/vocabulary';

const page = readFileSync(join(__dirname, '../docs/store-listing.md'), 'utf8');

/** Every field with a limit, in both stores and both languages. */
const fields = [...page.matchAll(/^\| ([^|]+) \| (\d+) \| ([^|]+) \|$/gm)].map(([, name, limit, text]) => ({ name, limit: Number(limit), text }));

it('reads every field', () => expect(fields).toHaveLength(12));

it.each(fields)('$name fits in $limit: $text', ({ limit, text }) => {
  expect([...text].length).toBeLessThanOrEqual(limit);
});

it.each(['English', 'Spanish'])('the %s description fits, and counts the words as they are', (language) => {
  const text = page.split(`### ${language} description\n`)[1].split(/\n##/)[0].trim();
  expect(text.length).toBeGreaterThan(500);
  expect(text.length).toBeLessThanOrEqual(4000);
  expect(text).toMatch(new RegExp(`\\b${FEELINGS.length} \\p{L}+ (?:and|y) ${SENSATIONS.length}\\b`, 'u'));
});
