import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const SCRIPT = join(__dirname, '..', '..', 'scripts', 'demo', 'assemble.mjs');
const PAGE = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export let home: string;
export let here: string;
let clock = 1_790_000_000;

export const git = (...args: string[]) =>
  execFileSync('git', args, {
    cwd: here,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_AUTHOR_DATE: `${++clock} +0000`, GIT_COMMITTER_DATE: `${clock} +0000`, GIT_CONFIG_GLOBAL: join(home, 'none'), GIT_CONFIG_NOSYSTEM: '1' },
  }).trim();
export const run = (...args: string[]) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: here, encoding: 'utf8' });
  return { status, out: stdout.trim(), said: stderr.trim() };
};
export const write = (file: string, text: string) => {
  mkdirSync(dirname(join(here, file)), { recursive: true });
  writeFileSync(join(here, file), text);
  git('add', file);
};
/** The page as this branch has it, with one line changed. */
export const page = (line: number, word: string) => readFileSync(join(here, 'src/page.txt'), 'utf8').split('\n').map((w, i) => (i === line ? word : w)).join('\n');
export const save = (message: string, demo?: 'on' | 'off') => git('commit', '-q', '--allow-empty', '-m', message, ...(demo ? ['-m', `Demo: ${demo}`] : []));
export const start = (branch: string, by = 'Ana') => {
  git('switch', '-q', '-c', branch, '--no-track', 'origin/main');
  git('config', 'user.name', by);
};
export const push = (branch: string) => {
  git('push', '-q', 'origin', `HEAD:refs/heads/${branch}`);
  git('fetch', '-q', '--prune', 'origin');
  return git('rev-parse', 'HEAD');
};
export const plan = (branch: string) => JSON.parse(run('plan', branch, git('rev-parse', `origin/${branch}`)).out);
export const at = (commit: string, file = 'src/page.txt') => git('show', `${commit}:${file}`);

/** What the two workflows do for a push that passes its checks. */
export function publish(branch: string) {
  const made = plan(branch);
  if (!made.publish) throw new Error(`${branch} is not on the demo`);
  const built = run('make', JSON.stringify(made));
  if (built.status !== 0) return built;
  const checked = run('verify', JSON.stringify(made), built.out);
  if (checked.status !== 0) return checked;
  git('push', '-q', 'origin', `${built.out}:refs/heads/demo`);
  git('fetch', '-q', 'origin');
  return { status: 0, out: built.out, said: checked.out };
}
/** An experiment that changes one line of the page and asks to be on the demo. */
export function experiment(branch: string, line: number, word: string, by?: string) {
  start(branch, by);
  write('src/page.txt', page(line, word));
  save(`Say ${word}`, 'on');
  return push(branch);
}

/** One repository is made, and each case works on its own copy of it, thrown away after. "origin" is a folder beside it. */
export function eachWithItsOwnRepository() {
  let first: string;
  beforeAll(() => {
    first = home = mkdtempSync(join(tmpdir(), 'demo-first-'));
    here = join(home, 'work');
    mkdirSync(here);
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(home, 'origin')]);
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Sam');
    git('config', 'user.email', 'someone@example.com');
    git('config', 'core.autocrlf', 'false');
    git('remote', 'add', 'origin', '../origin');
    write('src/page.txt', `${PAGE.join('\n')}\n`);
    write('package.json', '{}\n');
    save('Begin');
    push('main');
  });
  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'demo-'));
    cpSync(first, home, { recursive: true });
    here = join(home, 'work');
  });
  const clear = (folder: string) => rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
  afterEach(() => clear(home));
  afterAll(() => clear(first));
}
