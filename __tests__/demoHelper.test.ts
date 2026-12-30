import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { eachWithItsOwnRepository, experiment, git, here, page, publish, push, save, start, write } from './helpers/demoRepository';

// What Claude hears back when it puts something on the demo. The demo here is a small server that says which build it has.

eachWithItsOwnRepository();

let site: Server;
let serving = '';
beforeAll(async () => {
  site = createServer((_, res) => void res.end(serving && JSON.stringify({ build: serving })));
  await new Promise<void>((done) => site.listen(0, '127.0.0.1', done));
});
afterAll(() => void site.close());
beforeEach(() => void (serving = ''));

/** It asks once and does not wait. GH_HOST keeps it from asking GitHub about a commit GitHub never saw. */
const helper = (args: string[], address = `http://127.0.0.1:${(site.address() as AddressInfo).port}`) =>
  new Promise<{ code: number | null; said: string }>((done) => {
    const child = spawn(process.execPath, [join(__dirname, '..', 'scripts', 'demo.mjs'), ...args], {
      env: { ...process.env, DEMO_REPO: here, DEMO_SITE: address, DEMO_MINUTES: '0', GH_HOST: 'nowhere.invalid', GH_TOKEN: '' },
    });
    let said = '';
    child.stdout.on('data', (d) => (said += d));
    child.stderr.on('data', (d) => (said += d));
    child.on('close', (code) => done({ code, said }));
  });

it('says "live" only once the demo itself serves this version', async () => {
  start('design/softer-cards');
  write('src/page.txt', page(0, 'ONE'));
  expect(await helper(['on'])).toMatchObject({ code: 1, said: expect.stringMatching(/not committed/) });
  save('Softer cards');

  const pushed = await helper(['on']);
  expect(pushed).toMatchObject({ code: 3, said: expect.stringMatching(/Pushed design\/softer-cards[\s\S]*PENDING/) });
  expect(pushed.said).not.toMatch(/LIVE/);

  serving = publish('design/softer-cards').out;
  expect(await helper(['wait'])).toMatchObject({ code: 0, said: expect.stringMatching(/^LIVE: design\/softer-cards is on the demo, as build [0-9a-f]{7}/) });
  // A session that cannot open the demo says so.
  expect(await helper(['wait'], 'http://127.0.0.1:1')).toMatchObject({ code: 3, said: expect.stringMatching(/^PENDING: build [0-9a-f]{7} is published[\s\S]*cannot say that it is live/) });
});

it('does not take an older version for the newest, and says when an idea is gone', async () => {
  experiment('design/softer-cards', 0, 'ONE');
  serving = publish('design/softer-cards').out;
  expect((await helper(['wait'])).code).toBe(0);
  write('src/page.txt', page(0, 'UNO'));
  save('Say UNO');
  push('design/softer-cards');
  expect((await helper(['wait'])).code).toBe(3);

  expect((await helper(['off'])).said).toMatch(/PENDING/);
  serving = publish('design/softer-cards').out;
  expect(await helper(['wait'])).toMatchObject({ code: 0, said: expect.stringMatching(/no longer shows design\/softer-cards/) });
});

it('sends an idea again when it was asked for and never arrived', async () => {
  const first = experiment('design/lost', 0, 'ONE');
  expect((await helper(['on'])).code).toBe(3);
  const second = git('ls-remote', 'origin', 'refs/heads/design/lost').split('\t')[0]!;
  expect(second).not.toBe(first);
  // Once it is there, asking again changes nothing.
  git('fetch', '-q', 'origin');
  serving = publish('design/lost').out;
  expect(await helper(['on'])).toMatchObject({ code: 0, said: expect.stringMatching(/LIVE/) });
  expect((await helper(['on'], 'http://127.0.0.1:1')).said).toMatch(/PENDING/);
  expect(git('ls-remote', 'origin', 'refs/heads/design/lost')).toContain(second);
});

it('says what is in the way before anything is pushed', async () => {
  experiment('design/first', 4, 'FIVE');
  serving = publish('design/first').out;
  start('fix/same-line');
  write('src/page.txt', page(4, 'cinco'));
  save('Say cinco');
  expect(await helper(['on'])).toMatchObject({ code: 2, said: expect.stringMatching(/^NOT YET: fix\/same-line and design\/first change the same places[\s\S]*Nothing was pushed/) });
  expect(git('ls-remote', 'origin', 'refs/heads/fix/same-line')).toBe('');
});

it('lists every experiment, who made it and whether it is on the demo', async () => {
  experiment('design/first', 0, 'ONE', 'Ana');
  serving = publish('design/first').out;
  start('design/quiet', 'Sam');
  write('src/page.txt', page(8, 'NINE'));
  save('Say NINE');
  push('design/quiet');
  const { code, said } = await helper(['list']);
  expect(code).toBe(0);
  expect(said).toMatch(/design\/first: on the demo\n {2}Ana, [\d-]+, commits: 1\. Newest: Say ONE/);
  expect(said).toMatch(/design\/quiet: never on the demo\n {2}Sam/);
  expect(said).toContain(`The demo is serving build ${serving.slice(0, 7)}.`);
});
