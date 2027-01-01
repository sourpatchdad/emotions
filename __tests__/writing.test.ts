import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// docs/writing.md, as far as a test can read. The words in the app have their own test (locales.test.ts).
const ROOT = join(__dirname, '..');
const markdown = (folder: string) => readdirSync(join(ROOT, folder)).filter((name) => name.endsWith('.md')).map((name) => join(folder, name).replaceAll('\\', '/'));
const PAGES = [...markdown('.'), ...markdown('docs'), ...markdown('deploy'), ...markdown('.github')];

/** Every line a person reads, without code and addresses. */
const read = (page: string) =>
  readFileSync(join(ROOT, page), 'utf8')
    .replace(/```[\s\S]*?```|<!--[\s\S]*?-->/g, (gone) => gone.replace(/[^\n]/g, ''))
    .split('\n')
    .map((line, i) => ({ at: `${page}:${i + 1}`, line: line.replace(/`[^`]*`/g, 'code').replace(/\]\([^)]*\)/g, ']').replace(/npm run \S+ -- /g, '') }));
const lines = PAGES.flatMap(read);
const found = (pattern: RegExp, except: string[] = []) => lines.filter(({ at, line }) => pattern.test(line) && !except.some((page) => at.startsWith(page))).map(({ at, line }) => `${at} ${line.trim()}`);

it('reads every page', () => expect(PAGES).toEqual(expect.arrayContaining(['README.md', 'AGENTS.md', 'docs/writing.md', 'docs/feedback.md'])));

it('uses no dash for a pause', () => expect(found(/[\u2013\u2014]|\s--\s/)).toEqual([]));

// Two pages show what the Slack messages look like.
it('has no emoji', () => expect(found(/\p{Emoji_Presentation}/u, ['docs/demo-deployments.md', 'docs/designing-with-claude.md'])).toEqual([]));

it('has no exclamation marks', () => expect(found(/[\p{L}\d]["')*]*!(?:\s|$|["')*])/u)).toEqual([]));

it('names the thing itself', () => expect(found(/\b(?:tapestry|ecosystem|realm|delve|certainly|great question)\b/i, ['docs/writing.md'])).toEqual([]));

// DESIGN.md names two parts in one item of a list.
it('has no bold inside a sentence', () => expect(found(/[\p{Ll},] \*\*[^*]+\*\*/u, ['DESIGN.md'])).toEqual([]));
