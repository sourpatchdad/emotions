// Gets a Claude Code session on the web ready to work. .claude/settings.json runs it as a session starts.
// On anyone's own computer it does nothing. It needs no secret, no Docker and no paid service.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { env } from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const NAMED = /^(feature|fix|design|docs|chore)\/[a-z0-9]+(-[a-z0-9]+){0,4}$/;

// What is printed here is the first thing Claude reads in the session.
if (env.CLAUDE_CODE_REMOTE === 'true') {
  const have = join(ROOT, 'node_modules', '.package-lock.json');
  const fresh = existsSync(have) && statSync(have).mtimeMs >= statSync(join(ROOT, 'package-lock.json')).mtimeMs;
  if (!fresh) {
    const npm = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: ROOT, encoding: 'utf8' });
    if (npm.status === 0) console.log('The packages are installed.');
    else console.log(`The packages are not installed. Run npm ci and read what it says.\n${(npm.stderr ?? '').split('\n').slice(-12).join('\n')}`);
  }
  // Git starts there as "Claude", and a commit under that name can never go into main. The person is whoever GitHub is signed in as.
  const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout?.trim() ?? '';
  const email = git('config', 'user.email');
  if (!email || /@(?:anthropic|openai)\.com$/i.test(email)) {
    const asked = spawnSync('gh', ['api', 'user'], { encoding: 'utf8', timeout: 20_000 });
    try {
      const { id, login, name } = JSON.parse(asked.stdout);
      if (!id || !login) throw new Error('nobody');
      git('config', 'user.name', name || login);
      git('config', 'user.email', `${id}+${login}@users.noreply.github.com`);
      console.log(`Commits here are by ${name || login}.`);
    } catch {
      console.log('Git has no person to commit as. Before the first commit, set user.name and user.email to the person you work for (AGENTS.md, Git). A commit by Claude cannot go into main.');
    }
  }
  const branch = spawnSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).stdout?.trim();
  if (branch && branch !== 'main' && !NAMED.test(branch)) {
    console.log(`This session is on "${branch}". Before the first push, name it for what it changes, such as: git branch -m design/journal-colors`);
  }
  console.log('To see a screen: npm run look journal. To check a design change: npm run verify:design. To put it on the demo: npm run demo -- on. CLAUDE.md says how to work with the person here.');
}
