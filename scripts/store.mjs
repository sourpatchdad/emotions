// The store page at Apple, from the texts in store/. Nathan runs it, or asks for exactly that run. docs/store-releases.md says how.
//
//   npm run store -- check      is everything here in order, and is it the right app at Apple? Reads only
//   npm run store -- diff       what a save would change, before and after. Reads only
//   npm run store -- save       keeps a copy of what Apple has, then saves the drafts
//                               --testflight     also what testers read. They see that at once, without a review
//                               --replace FIELD  also where somebody changed FIELD in App Store Connect. Once for each
//   npm run store -- pictures   what would be uploaded. With --upload, the pictures Nathan approved go to Apple
//
// It saves drafts. It cannot send the app to review, release it or delete anything: scripts/store/api.js has the whole list.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { HOME, account, connect, stayPrivate } from './store/api.js';
import { addresses, deadLinks, faults, plan, readApple, readListing, rightVersion, save, shown } from './store/listing.js';
import { approved, notThere, readPictures, sendPictures } from './store/pictures.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const [what, ...rest] = argv.slice(2);
const say = (text) => console.log(text);

async function main() {
  const replace = [];
  let upload = false;
  let testflight = false;
  for (let i = 0; i < rest.length; i++) {
    if (what === 'save' && rest[i] === '--replace' && rest[i + 1]) replace.push(rest[++i]);
    else if (what === 'save' && rest[i] === '--testflight') testflight = true;
    else if (what === 'pictures' && rest[i] === '--upload') upload = true;
    else throw new Error(`${what} does not know ${rest[i]}.`);
  }
  if (!['check', 'diff', 'save', 'pictures'].includes(what)) throw new Error('Say check, diff, save or pictures.');

  const listing = readListing(ROOT);
  const wrong = [...faults(listing), ...(await deadLinks(listing)).map((address) => `This address does not open: ${address}`)];
  if (wrong.length > 0) throw new Error(wrong.join('\n'));
  if (what === 'check') say('The files are in order.');
  const waits = listing.site.address && Object.keys(addresses(listing.site, 'en-US')).length === 0;
  const apple = connect(account(stayPrivate()));
  const now = await readApple(apple, listing);
  say(`${now.app.attributes.name}, ${listing.bundleId}, version ${now.version.attributes.versionString}: ${now.version.attributes.appVersionState}`);

  if (what === 'save' || what === 'pictures') rightVersion(listing, now.version);
  else {
    try {
      rightVersion(listing, now.version);
    } catch (e) {
      say(`WRONG VERSION. ${e.message}`);
      process.exitCode = 1;
    }
  }
  if (waits) say(`Held back until they are checked in store/site/site.json: ${Object.values(addresses(listing.site, 'en-US', true)).join(', ')}`);

  if (what === 'pictures') {
    const pictures = approved(ROOT);
    const state = await readPictures(apple, now);
    const sent = await sendPictures(apple, listing, now, pictures, state, { upload, tell: say });
    if (!upload) return say('Nothing was uploaded.');
    const gone = notThere(pictures, await readPictures(apple, now));
    if (gone.length > 0) throw new Error(`Apple does not show these: ${gone.join(', ')}. Look in App Store Connect.`);
    say(`${sent} uploaded or placed, and all ${pictures.length} are on their pages. Look at their order in App Store Connect.`);
    return;
  }

  const absent = Object.keys(listing.builds).filter((number) => !now.builds[number]);
  if (absent.length > 0) say(`Apple has no build ${absent.join(', ')} of version ${listing.release}, so its What to Test was left out.`);

  // What this tool saved last, so a change somebody made by hand can be told from our own older text.
  const memory = join(HOME, `saved-${listing.appId}.json`);
  let before = {};
  try {
    before = JSON.parse(readFileSync(memory, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error(`${memory} cannot be read. Look at it before you save anything.`);
  }
  const { requests, clashes } = plan(listing, now, before, replace);
  const fields = new Set([...requests.flatMap((r) => r.changes), ...clashes].map((c) => c.where));
  const unknown = replace.filter((where) => !fields.has(where));
  if (unknown.length > 0) throw new Error(`There is nothing to replace in ${unknown.join(', ')}.`);
  if (what === 'check') {
    say(requests.length + clashes.length === 0 ? 'Apple has exactly what is here.' : `${fields.size} fields differ. Run diff to see them.`);
    return;
  }
  for (const { label, changes } of requests) for (const c of changes) say(`\n${c.where} (${label})\n  before: ${shown(c.where, c.now)}\n  after:  ${shown(c.where, c.next)}`);
  for (const c of clashes) say(`\n${c.where}: somebody wrote this in App Store Connect, so it stays.\n  there: ${shown(c.where, c.now)}\n  here:  ${shown(c.where, c.next)}\n  To use ours: npm run store -- save --replace "${c.where}"`);
  if (what === 'diff') return;
  if (clashes.length > 0) throw new Error('Nothing was saved. Take their text into store/, or name the field with --replace.');
  const waiting = testflight ? [] : requests.filter((r) => r.testers);
  if (waiting.length > 0) say(`\nLeft alone, because testers see it at once: ${waiting.map((r) => r.label).join(', ')}. Add --testflight to save it too.`);
  if (requests.length === waiting.length) return say('Nothing to save.');
  const seen = Object.fromEntries(requests.flatMap((r) => r.changes).map((c) => [c.where, c.now]));

  const folder = join(HOME, 'backups');
  mkdirSync(folder, { recursive: true });
  const copy = join(folder, `${listing.appId}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(copy, JSON.stringify(now, null, 2), { flag: 'wx', mode: 0o600 });
  say(`\nWhat Apple had is in ${copy}`);
  const remember = (known) => {
    writeFileSync(`${memory}.new`, JSON.stringify(known, null, 2), { mode: 0o600 });
    renameSync(`${memory}.new`, memory);
  };
  let testers = 0;
  const tell = (r) => {
    if (r.testers) testers += 1;
    say(`Saved ${r.label}`);
  };
  const done = await save(apple, listing, { before, replace, seen, testflight, remember, tell });
  say(`${done.length} saved, and read back from Apple. ${testers > 0 ? `Testers can see ${testers} of them now. The rest are drafts.` : 'These are drafts.'} Nothing was sent to review.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
