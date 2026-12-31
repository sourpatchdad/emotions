import { execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { eachWithItsOwnRepository, experiment, git, push, run, save, start, write } from './helpers/demoRepository';

const ROOT = join(__dirname, '..');
const SHA = 'abc1234'.padEnd(40, '0');

describe('a message', () => {
  let slack: Server;
  let heard: string[] = [];
  let answer = 200;
  beforeAll(async () => {
    slack = createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        heard.push(body);
        res.statusCode = answer;
        res.end();
      });
    });
    await new Promise<void>((done) => slack.listen(0, '127.0.0.1', done));
  });
  afterAll(() => void slack.close());
  beforeEach(() => {
    heard = [];
    answer = 200;
  });

  const tell = (kind: string, more: Record<string, string> = {}) =>
    new Promise<{ code: number | null; said: string }>((done) => {
      const HOOK = `http://127.0.0.1:${(slack.address() as AddressInfo).port}/a-secret-address`;
      const child = execFile(
        process.execPath,
        [join(ROOT, 'scripts/demo/slack.mjs'), kind],
        { env: { ...process.env, BY: 'Darleny', WHAT: 'Softer cards', SHA, HOOK, ...more } },
        (_, out, err) => done({ code: child.exitCode, said: out + err }),
      );
    });

  it('has who, what and which commit', async () => {
    for (const kind of ['building', 'published', 'failed']) expect(await tell(kind)).toMatchObject({ code: 0, said: expect.stringMatching(/Sent\.\n$/) });
    expect(heard.map((body) => JSON.parse(body).text)).toEqual([
      "🛠️ *Building*\nDarleny's changes are being checked and built.\n> Softer cards\n`abc1234`",
      '📦 *Published*\nThe new version is ready. The demo will update by itself within about five minutes.\n> Softer cards\n`abc1234`',
      "❌ *Build failed*\nDarleny's changes couldn't be published. The demo still shows the version before.\n> Softer cards\n`abc1234`",
    ]);
  });

  it('takes words from a commit as words, on one line', async () => {
    await tell('building', { BY: '<!here>', WHAT: `One\n<!channel> & <https://example.com|two> \`three\` ${'long '.repeat(60)}`, SHA: 'not a commit' });
    const [, whose, what, ...rest] = JSON.parse(heard[0]).text.split('\n');
    expect(whose).toMatch(/^&lt;!here&gt;'s changes/);
    expect(what).toMatch(/^> One &lt;!channel&gt; &amp; &lt;https:\/\/example\.com\|two&gt; three long .*…$/);
    expect(rest).toEqual([]);
  });

  it('never stands in the way, and never prints the address', async () => {
    answer = 500;
    expect(await tell('building')).toMatchObject({ code: 0, said: expect.stringMatching(/Slack said 500/) });
    expect(heard).toHaveLength(1);
    for (const HOOK of ['http://127.0.0.1:1/a-secret-address', 'not a-secret-address']) {
      const away = await tell('building', { HOOK });
      expect(away).toMatchObject({ code: 0, said: expect.stringMatching(/could not be reached/) });
      expect(away.said).not.toMatch(/a-secret-address/);
    }
    expect(await tell('building', { HOOK: '' })).toMatchObject({ code: 0, said: expect.stringMatching(/No Slack address/) });
    expect(await tell('something else')).toMatchObject({ code: 0 });
  });
});

describe('who and what', () => {
  eachWithItsOwnRepository();
  const about = (branch: string) => JSON.parse(run('about', branch, git('rev-parse', `origin/${branch}`)).out);

  it('goes by first names, and Darleny by hers', () => {
    experiment('design/cards', 0, 'ONE', 'dardar');
    expect(about('design/cards')).toEqual({ publish: true, by: 'Darleny', what: 'Say ONE' });
    save('Take this off the demo', 'off');
    push('design/cards');
    // Never published, so taking it off changes nothing.
    expect(about('design/cards')).toEqual({ publish: false, by: 'Darleny', what: 'Off the demo: Say ONE' });
  });

  it('says nothing is for the demo when a branch never asked', () => {
    start('design/quiet', 'Ana Ruiz');
    write('src/page.txt', 'other\n');
    save('Try it');
    push('design/quiet');
    expect(about('design/quiet')).toEqual({ publish: false, by: 'Ana', what: 'Try it' });
  });

  it('names the work a merge brought, and who did it', () => {
    experiment('design/cards', 0, 'ONE', 'dardar');
    git('switch', '-q', 'main');
    git('config', 'user.name', 'Nathan Nicholas');
    git('merge', '-q', '--no-ff', '-m', 'Merge pull request #7 from someone/design/cards', '-m', 'Softer cards in the journal', 'design/cards');
    push('main');
    expect(about('main')).toEqual({ publish: true, by: 'Darleny', what: 'Softer cards in the journal' });
    save('Change one word');
    push('main');
    expect(about('main')).toEqual({ publish: true, by: 'Nathan', what: 'Change one word' });
  });
});

it('keeps the address where no branch can read it', () => {
  const folder = join(ROOT, '.github/workflows');
  const files = Object.fromEntries(readdirSync(folder).map((name) => [name, readFileSync(join(folder, name), 'utf8')]));
  const uses = Object.keys(files).filter((name) => files[name].includes('SLACK_WEBHOOK'));
  expect(uses).toEqual(['demo-slack.yml']);
  for (const name of uses) {
    // GitHub takes these from main, whatever a branch says.
    expect(files[name]).toMatch(/\non:\n {2}workflow_run:\n(?: {4}.*\n)+\n/);
    const jobs = files[name].slice(files[name].indexOf('\njobs:')).split(/\n(?= {2}[a-z-]+:\n)/).slice(1);
    const withIt = jobs.filter((job) => job.includes('SLACK_WEBHOOK'));
    expect(withIt).toHaveLength(1);
    expect(withIt[0]).toMatch(/^ {2}tell:\n[\s\S]*\n {4}environment: slack\b[\s\S]*ref: main\n/);
    expect(withIt[0]).not.toMatch(/: write|npm |docker /);
    // Nothing waits for it.
    expect(files[name]).not.toMatch(/needs:.*\btell\b/);
  }
});
