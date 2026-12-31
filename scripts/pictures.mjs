// Brings the pictures the app shows from docs/design/pictures into src/ui/art/pictures.ts.
// Run it after drawing one again, or after adding a name below: npm run pictures
import { readFileSync, writeFileSync } from 'node:fs';

/** Only these are part of the app. Every other picture stays in the library and adds nothing to the download. */
const USED = [
  ...['journal-empty', 'patterns-empty', 'no-match', 'private'].map((name) => `moment/${name}`),
  // Beside what a feeling came with most, in Patterns (src/features/patterns/around.ts).
  ...['morning', 'day', 'evening'].map((name) => `time/${name}`),
  ...['beach', 'bed', 'cafe', 'car', 'doctor', 'garden', 'gym', 'home', 'kitchen', 'library', 'outdoors', 'plane', 'school', 'store', 'train', 'work', 'somewhere'].map((name) => `place/${name}`),
  ...['baby', 'cat', 'coworkers', 'dog', 'family', 'group', 'on-your-own', 'with-someone'].map((name) => `company/${name}`),
];

const root = new URL('..', import.meta.url);
const used = USED.map((name) => {
  const svg = readFileSync(new URL(`docs/design/pictures/${name}.svg`, root), 'utf8').trim();
  return `  '${name.split('/')[1]}':\n    '${svg.replaceAll("'", "\\'").replaceAll('\n', '')}',`;
});

writeFileSync(
  new URL('src/ui/art/pictures.ts', root),
  `// Made by scripts/pictures.mjs from docs/design/pictures. Change a picture there, then run: npm run pictures\n\nexport const PICTURES = {\n${used.join('\n')}\n} as const;\n`,
);
console.log(`${USED.length} pictures are now in the app.`);
