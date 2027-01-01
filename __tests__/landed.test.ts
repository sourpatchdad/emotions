import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { eachWithItsOwnRepository, git, here, page, push, save, start, write } from './helpers/demoRepository';

// Whether a branch is told that main has its work already, however it got there.

eachWithItsOwnRepository();

const script = join(__dirname, '..', 'scripts', 'landed.mjs');
const node = (args: string[], input = '') => {
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { encoding: 'utf8', input, env: { ...process.env, LANDED_REPO: here } });
  return { status, out: stdout.trim(), said: stderr.trim() };
};
const landed = (...args: string[]) => node([script, ...args]).out;
const before = (command: string) => node([script, 'push'], JSON.stringify({ tool_input: { command } }));

/** Softer cards, in two commits on two lines of the page. */
function cards() {
  start('design/softer-cards');
  write('src/page.txt', page(0, 'ONE'));
  save('Say ONE');
  write('src/page.txt', page(8, 'NINE'));
  save('Say NINE');
  push('design/softer-cards');
}
function merge(branch: string, number: number) {
  git('switch', '-q', '--detach', 'origin/main');
  git('merge', '-q', '--no-ff', '-m', `Merge pull request #${number} from a/${branch}`, `origin/${branch}`);
  push('main');
}
/** Another branch takes some of its commits along. */
function copy(...commits: string[]) {
  start('feature/december', 'Sam');
  git('cherry-pick', '-x', ...commits);
  push('feature/december');
  merge('feature/december', 8);
  git('switch', '-q', 'design/softer-cards');
}

it('says nothing about new work, or a branch that was only just started', () => {
  cards();
  expect(landed('hello')).toBe('');
  expect(before('git push')).toEqual({ status: 0, out: '', said: '' });
  start('design/quiet-week');
  expect(landed('hello')).toBe('');
});

it('stops a push once the branch was merged, and names the pull request', () => {
  cards();
  merge('design/softer-cards', 7);
  git('switch', '-q', 'design/softer-cards');
  git('push', '-q', 'origin', '--delete', 'design/softer-cards');
  expect(landed('hello')).toMatch(/^Everything on design\/softer-cards is in main already, with #7\. Stop pushing/);
  for (const command of ['git push', 'git commit -m "x" && git push -u origin HEAD', 'git -C . push origin HEAD', 'npm run demo -- on']) {
    expect(before(command)).toMatchObject({ status: 2, said: expect.stringMatching(/Stop pushing/) });
  }
  for (const command of ['git status', 'git pull', 'git push origin --delete design/softer-cards', 'npm run demo -- list']) expect(before(command).status).toBe(0);
  expect(landed('design/softer-cards')).toMatch(/GitHub deleted it/);
});

it('knows work that came in with another branch, whole or in part', () => {
  cards();
  copy('origin/design/softer-cards~1');
  expect(landed('hello')).toMatch(/^Part of design\/softer-cards is in main already: 1 of its 2 commits[\s\S]*src\/page\.txt[\s\S]*only for that/);
  const sent = before('git push');
  expect(sent.status).toBe(0);
  expect(JSON.parse(sent.out).hookSpecificOutput).toMatchObject({ hookEventName: 'PreToolUse', additionalContext: expect.stringMatching(/1 of its 2/) });

  git('branch', '-q', '-D', 'feature/december');
  copy('origin/design/softer-cards');
  expect(landed('hello')).toMatch(/^Everything on design\/softer-cards is in main already\./);
  expect(before('git push').status).toBe(2);
});

it('knows that all of it came in when main changed the same lines since', () => {
  cards();
  copy('origin/design/softer-cards~1', 'origin/design/softer-cards');
  start('fix/nine-again');
  write('src/page.txt', page(8, 'NINE AND A HALF'));
  save('Say a little more');
  push('fix/nine-again');
  merge('fix/nine-again', 9);
  git('switch', '-q', 'design/softer-cards');
  expect(landed('hello')).toMatch(/^Everything on design\/softer-cards is in main already\./);
});

it('looks at the branch a push names, whichever one is checked out', () => {
  cards();
  merge('design/softer-cards', 7);
  start('design/quiet-week');
  write('src/page.txt', page(4, 'FIVE'));
  save('Say FIVE');
  // On new work, sending the merged one.
  for (const command of ['git push origin design/softer-cards', 'git push -u origin "design/softer-cards" 2>&1 | tail -1', 'git push origin +refs/heads/design/softer-cards:refs/heads/design/softer-cards', 'git push origin design/quiet-week design/softer-cards']) {
    expect(before(command)).toMatchObject({ status: 2, said: expect.stringMatching(/^Everything on design\/softer-cards/) });
  }
  expect(before('git push -u origin design/quiet-week 2>&1').status).toBe(0);
  // On the merged one, sending new work.
  git('switch', '-q', 'design/softer-cards');
  expect(before('git push origin design/quiet-week')).toEqual({ status: 0, out: '', said: '' });
  expect(before('git push origin "$branch"')).toEqual({ status: 0, out: '', said: '' });
  expect(before('git push origin HEAD:design/softer-cards').status).toBe(2);
  expect(before('git push').status).toBe(2);
});

it('says nothing about a command that is only written down, or that goes to another branch first', () => {
  cards();
  merge('design/softer-cards', 7);
  git('switch', '-q', 'design/softer-cards');
  const quiet = ["cat > notes.md <<'E'\nThen run git push, or npm run demo -- on.\nE", 'git commit -m "Say when git push is stopped"', 'grep -rn "git push origin" docs', 'git switch -c design/next origin/main && git push -u origin HEAD', 'cd ../other && git push'];
  for (const command of quiet) expect([command, before(command).status]).toEqual([command, 0]);
  for (const command of ["cat > notes.md <<'E'\nWords.\nE\ngit push", 'git commit -m "Two words" && git push', 'git push && git switch main', 'git push; cd ..']) expect(before(command).status).toBe(2);
});

it('lets the session go on when GitHub does not answer', () => {
  cards();
  git('remote', 'set-url', 'origin', '../nowhere');
  expect(before('git push')).toEqual({ status: 0, out: '', said: '' });
});

it('tells a pull request once, and says nothing to new work', () => {
  cards();
  const sha = git('rev-parse', 'HEAD');
  git('push', '-q', 'origin', 'HEAD:refs/pull/5/head');
  const twice = () => {
    const code = `import { pulls } from ${JSON.stringify(pathToFileURL(script).href)};
      const said = [];
      const ask = (path, method, body) => path.includes('/pulls?') ? [{ number: 5, head: { sha: '${sha}' } }] : method === 'POST' ? said.push({ user: { login: 'github-actions[bot]' }, ...body }) : said;
      const failed = [...pulls('a/b', ask), ...pulls('a/b', ask)];
      console.error(JSON.stringify({ failed, said: said.map((c) => c.body) }));`;
    return JSON.parse(node(['--input-type=module', '-e', code]).said);
  };
  expect(twice()).toEqual({ failed: [], said: [] });
  copy('origin/design/softer-cards~1');
  expect(twice()).toEqual({ failed: [], said: [expect.stringMatching(/Part of this is in `main` already:\*\* 1 of its 2[\s\S]*`src\/page\.txt`/)] });
});

it('names what is on the demo and has no pull request, and nothing else', () => {
  cards();
  const left = (...open: string[]) => {
    const code = `import { waiting } from ${JSON.stringify(pathToFileURL(script).href)};
      console.error(JSON.stringify(waiting('a/b', () => ${JSON.stringify(open.map((ref) => ({ head: { ref } })))})));`;
    return JSON.parse(node(['--input-type=module', '-e', code]).said);
  };
  const say = (word: string) => {
    git('commit', '-q', '--allow-empty', '-m', 'Turn it', '-m', `Demo: ${word}`);
    push('design/softer-cards');
  };
  expect(left()).toEqual([]);
  say('on');
  expect(left()).toEqual(['design/softer-cards']);
  expect(left('design/softer-cards')).toEqual([]);
  say('off');
  expect(left()).toEqual([]);
  say('on');
  merge('design/softer-cards', 7);
  expect(left()).toEqual([]);
});
