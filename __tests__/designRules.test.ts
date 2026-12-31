import fs from 'node:fs';
import path from 'node:path';

// The parts of DESIGN.md and AGENTS.md a computer can check. Each failure says what to do instead.

const ROOT = path.join(__dirname, '..');
const walk = (folder: string): string[] =>
  fs.readdirSync(path.join(ROOT, folder), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${folder}/${f.name}`) : [`${folder}/${f.name}`]));
const code = walk('src').filter((f) => /\.tsx?$/.test(f));
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

/** Every line of the app's code that matches, as file:line. Comments are skipped. */
function lines(pattern: RegExp, files: string[], advice: string): string[] {
  return files.flatMap((file) =>
    read(file)
      .split('\n')
      .flatMap((line, i) => (/^\s*(\/\/|\/?\*)/.test(line) || !pattern.test(line) ? [] : [`${file}:${i + 1} has "${pattern.exec(line)![0]}". ${advice}`])),
  );
}

/** Paint has its own colors: the hours, the pictures and the wheel. Everything else uses the theme. */
const PAINT = [/^src\/theme\//, /^src\/ui\/art\//, /^src\/ui\/TimeMark\.tsx$/, /^src\/features\/wheel\//, /^src\/features\/checkin\/World\.tsx$/, /^src\/features\/journal\/EntryPainting\.tsx$/, /^src\/features\/sharing\/reportFile\.web\.ts$/];
const plain = code.filter((f) => !PAINT.some((p) => p.test(f)));
const outsideTheme = code.filter((f) => !f.startsWith('src/theme/'));

it('takes every color of a control, a word or a surface from the theme', () => {
  expect(lines(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?=['"])|\brgba?\(|\bhsla?\(|\boklch\(/, plain, 'Use a color from usePalette(). If a new one is needed, add it to src/theme/index.ts for light and for dark.')).toEqual([]);
});

it('sets type from the scale, so words look the same on iPhone and Android', () => {
  expect(lines(/\bfontWeight\b/, code, 'Android ignores it with these fonts. Use ui.medium, ui.strong or headingFace.')).toEqual([]);
  expect(lines(/\bfontSize: *\d|\blineHeight: *\d|\bfontFamily: *['"]/, outsideTheme, 'Use a size from type in src/theme/index.ts, or add one there.')).toEqual([]);
});

it('stays flat, like paper', () => {
  expect(lines(/\bshadow(Color|Offset|Opacity|Radius)\b|\bboxShadow\b|\belevation:|\bBlurView\b/, code, 'The app has no shadows or blur. Use the ground, a hairline or space to set things apart.')).toEqual([]);
});

it('draws its icons and says things plainly', () => {
  const words = walk('src/i18n/locales');
  expect(lines(/\p{Extended_Pictographic}/u, [...code, ...words], 'No emoji. Draw an icon in src/ui/Icons.tsx or use a word.')).toEqual([]);
  expect(lines(/[\u2013\u2014]/, words, 'No long dashes in what people read. Use a comma or a period.')).toEqual([]);
  expect(lines(/[!¡]/, words, 'The voice is calm. End with a period.')).toEqual([]);
});

/** What each part may use, so a change to how something looks cannot reach what is saved. */
const APART: [part: RegExp, mayNotUse: RegExp, why: string][] = [
  [/^src\/theme\//, /from '\.\.\/(features|storage|domain|app)[\/']/, 'The theme holds color, type and spacing only.'],
  [/^src\/domain\//, /from '(\.\.\/)+(features|storage|ui|app|theme)[\/']|from 'react/, 'What a check-in is does not depend on how it looks.'],
  [/^src\/ui\/(art\/|(Icons|TimeMark|ChoicePill|PillButton|SearchField|SegmentToggle|ScreenHeader|Tap)\.tsx)/, /from '(\.\.\/)+(storage[\/']|app\/(?!shell'))/, 'A shared piece gets what it shows from the screen that uses it.'],
  [/^src\/features\/(journal\/(EntryRow|EntryPainting|WeekStrip)|checkin\/(World|DayArc|Lens|PickPill)|patterns\/(BodyWords|Bubbles|Days|Moments|Often|Section|Words))\.tsx$/, /from '(\.\.\/)+storage[\/']/, 'This part only draws. The screen reads and saves check-ins.'],
];

it('keeps how the app looks apart from what it saves', () => {
  expect(APART.flatMap(([part, mayNotUse, why]) => lines(mayNotUse, code.filter((f) => part.test(f)), why))).toEqual([]);
});

it('notices a part that draws reaching for what is saved', () => {
  const [, mayNotUse] = APART[APART.length - 1];
  expect("import { useCheckIns } from '../../storage';").toMatch(mayNotUse);
  expect("import { usePalette } from '../../theme';").not.toMatch(mayNotUse);
});
