// The texts in store/, and how they differ from what App Store Connect has. Nothing here talks to Apple or changes a file.
const { Buffer } = require('node:buffer');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { CONTACT } = require('./api.js');

const bytes = (text) => Buffer.byteLength(text, 'utf8');
const letters = (text) => [...text].length;
/** What each field may hold, by Apple's and Google's pages on December 31, 2026 (docs/store-releases.md). Apple counts keywords and notes in bytes. */
/** @type {Record<string, [number, (text: string) => number]>} */
const LIMITS = {
  name: [30, letters],
  subtitle: [30, letters],
  promotional_text: [170, letters],
  description: [4000, letters],
  keywords: [100, bytes],
  review_notes: [4000, bytes],
  whats_new: [4000, letters],
  title: [30, letters],
  short_description: [80, letters],
  full_description: [4000, letters],
};
const WEB = ['privacy_policy_url', 'support_url', 'marketing_url'];

/** The same text however a browser or Windows ended its lines. */
const plain = (text) => (text ?? '').replace(/\r\n?/g, '\n').trim();
const folders = (path) => (existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name) : []);
const texts = (path) =>
  Object.fromEntries((existsSync(path) ? readdirSync(path) : []).filter((name) => name.endsWith('.txt')).map((name) => [name.slice(0, -4), plain(readFileSync(join(path, name), 'utf8'))]));

/**
 * @param {string} root
 * @returns {{ appId: string, bundleId: string, version: string, copyright: string, primaryCategory: string, secondaryCategory: string, reviewNotes: string, release: string, site: any, languages: Record<string, Record<string, string>>, testflight: Record<string, Record<string, string>>, builds: Record<string, Record<string, string>> }}
 *
 * Everything in store/apple. An address that is not there yet is an empty file's worth of nothing: it is left alone at Apple.
 */
function readListing(root) {
  const apple = join(root, 'store/apple');
  const { version } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
  const languages = (folder) => Object.fromEntries(folders(folder).filter((name) => /^[a-z]{2}(-[A-Z]{2})?$/.test(name)).map((name) => [name, texts(join(folder, name))]));
  const builds = join(apple, 'testflight/builds');
  const site = JSON.parse(readFileSync(join(root, 'store/site/site.json'), 'utf8'));
  const pages = languages(apple);
  for (const [language, fields] of Object.entries(pages)) {
    const byHand = WEB.filter((field) => field in fields);
    if (byHand.length > 0) throw new Error(`store/apple/${language} has ${byHand.join(', ')}. The addresses come from store/site/site.json, where they wait until they are checked.`);
    Object.assign(fields, addresses(site, language));
  }
  return {
    ...JSON.parse(readFileSync(join(apple, 'app.json'), 'utf8')),
    version,
    reviewNotes: plain(readFileSync(join(apple, 'review_notes.txt'), 'utf8')),
    languages: pages,
    site,
    testflight: languages(join(apple, 'testflight')),
    builds: Object.fromEntries(folders(builds).map((number) => [number, texts(join(builds, number))])),
  };
}

/** Whether someone opened the address and wrote to the email. It holds the words that were checked, so a new address or email has to be checked again. */
const isChecked = (site, field) => Boolean(site?.[field]) && site.checked?.[field] === site[field];

/** The website's pages in one language. Apple gets them only when store/site/site.json says that both were checked. */
function addresses(site, language, proposed = false) {
  const { address } = site;
  if (!address || (!proposed && !(isChecked(site, 'address') && isChecked(site, 'email')))) return {};
  const home = `${address.replace(/\/$/, '')}/${language.startsWith('es') ? 'es/' : ''}`;
  return { privacy_policy_url: `${home}privacy/`, support_url: `${home}support/`, marketing_url: home };
}

/**
 * Nothing is written to another version than the one this release is for, and the number at Apple is never changed from here. So a
 * draft someone made for something else keeps its name and its texts.
 */
function rightVersion(listing, version) {
  const there = version.attributes.versionString;
  if (listing.release !== listing.version) throw new Error(`store/apple/app.json is for version ${listing.release}, and the app is ${listing.version}. Nothing was changed.`);
  if (there !== listing.release) throw new Error(`The draft at Apple is version ${there}, and this release is ${listing.release}. Nothing was changed. If it is the right draft, change its number in App Store Connect.`);
}

/** What is wrong with the texts themselves. Empty when nothing is. */
function faults(listing) {
  const wrong = [];
  const look = (where, field, text) => {
    const [limit, count] = LIMITS[field] ?? [];
    if (limit && count(text) > limit) wrong.push(`${where} has ${count(text)} and ${limit} fit.`);
    // In capitals, because "todo" is an everyday word in Spanish.
    if (/\b(?:PUBLISHER|CONTACT EMAIL|TODO|TBD|PLACEHOLDER)\b|[Ll]orem ipsum|example\.(?:com|org)/.test(text)) wrong.push(`${where} still has a placeholder.`);
    for (const part of ['address', 'email']) {
      const words = listing.site?.[part]?.replace(/^https?:\/\/|\/$/g, '');
      if (words && !isChecked(listing.site, part) && text.toLowerCase().includes(words.toLowerCase())) wrong.push(`${where} has the ${part} that is not checked yet in store/site/site.json.`);
    }
    if (WEB.includes(field) && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(text)) wrong.push(`${where} is not an https address.`);
    if (field === 'keywords' && text.split(',').some((word) => word !== word.trim() || letters(word) < 3)) wrong.push(`${where} has a space beside a comma, or a word of one or two letters.`);
  };
  for (const [language, fields] of Object.entries(listing.languages)) {
    for (const field of ['name', 'description', 'keywords']) if (!fields[field]) wrong.push(`${language}/${field} is empty.`);
    for (const [field, text] of Object.entries(fields)) look(`${language}/${field}`, field, text);
  }
  for (const [language, { description = '' }] of Object.entries(listing.testflight)) look(`testflight/${language}`, 'description', description);
  for (const [number, all] of Object.entries(listing.builds)) for (const [language, text] of Object.entries(all)) look(`build ${number}/${language}`, 'whats_new', text);
  look('review_notes', 'review_notes', listing.reviewNotes);
  return wrong;
}

// Only then does Apple take changes to the page. Anything later means it is being reviewed or is out.
const DRAFT = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'];

/** A phone number or a name is not for a screen that someone may share. */
const shown = (where, text) => (where.startsWith('review contact') ? '(the contact, not shown)' : text || '(empty)');

/** Everything at Apple that this tool may change, in one piece. It stops when the app is another one, or nothing is a draft. */
async function readApple(apple, { appId, bundleId, release }) {
  const { data: app } = await apple.get(`/v1/apps/${appId}`);
  if (app.id !== appId || app.attributes.bundleId !== bundleId) throw new Error(`Apple says ${appId} is ${app.attributes.bundleId}, and it should be ${bundleId}. Nothing was changed.`);
  const [infos, versions, testflight, builds, tested] = await Promise.all([
    apple.all(`/v1/apps/${appId}/appInfos?include=primaryCategory,secondaryCategory`),
    apple.all(`/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS`),
    apple.all(`/v1/apps/${appId}/betaAppLocalizations`),
    // Only those of this version and for the iPhone: another version may have a build with the same number.
    apple.all(`/v1/builds?filter[app]=${appId}&filter[preReleaseVersion.version]=${release}&filter[preReleaseVersion.platform]=IOS`),
    apple.maybe(`/v1/apps/${appId}/betaAppReviewDetail`),
  ]);
  const only = (list, state, what) => {
    const drafts = list.data.filter((x) => DRAFT.includes(x.attributes[state]));
    if (drafts.length !== 1) throw new Error(`There are ${drafts.length} drafts of ${what} at Apple, and this tool needs one. Look in App Store Connect.`);
    return drafts[0];
  };
  const numbers = builds.data.map((build) => build.attributes.version);
  const twice = numbers.find((number, i) => numbers.indexOf(number) !== i);
  if (twice) throw new Error(`Apple has two builds with the number ${twice}. Nothing was changed.`);
  const info = only(infos, 'state', 'the app information');
  const version = only(versions, 'appVersionState', 'a version');
  const [names, pages, review, notes] = await Promise.all([
    apple.all(`/v1/appInfos/${info.id}/appInfoLocalizations`),
    apple.all(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`),
    apple.maybe(`/v1/appStoreVersions/${version.id}/appStoreReviewDetail`),
    Promise.all(builds.data.map(async (build) => [build.attributes.version, { id: build.id, languages: (await apple.all(`/v1/builds/${build.id}/betaBuildLocalizations`)).data }])),
  ]);
  return { app, info, version, names: names.data, pages: pages.data, review, contact: tested?.attributes ?? {}, testflight: testflight.data, builds: Object.fromEntries(notes) };
}

const NAMES = { name: 'name', subtitle: 'subtitle', privacy_policy_url: 'privacyPolicyUrl' };
const PAGES = { description: 'description', keywords: 'keywords', promotional_text: 'promotionalText', support_url: 'supportUrl', marketing_url: 'marketingUrl' };

/**
 * What would change, one request for each thing at Apple. `before` holds what this tool saved last. A field that has something
 * else in it was written by a person in App Store Connect, so it is a clash and waits until someone names it in `replace`.
 * @param {any} listing
 * @param {any} apple
 * @param {any} [before]
 * @param {string[]} [replace]
 * @param {Set<string>} [fresh] languages this run added, where Apple filled in copies of the main language by itself
 */
function plan(listing, apple, before = {}, replace = [], fresh = new Set()) {
  const requests = [];
  const clashes = [];
  const compare = (where, now, next, copied) => {
    if (!next || plain(now) === plain(next)) return false;
    // Emptied by a person counts too. A field that never had anything in it does not.
    const theirs = plain(now) || plain(before[where]);
    if (theirs && plain(now) !== plain(before[where]) && !(copied && plain(now) === plain(copied)) && !replace.includes(where)) {
      clashes.push({ where, now: plain(now), next });
      return false;
    }
    return true;
  };
  const one = ({ type, parent, label, language, existing, fields, main, testers = false }) => {
    const changes = [];
    const attributes = {};
    for (const [field, [where, next]] of Object.entries(fields)) {
      const now = existing?.attributes[field];
      if (compare(where, now, next, main?.attributes[field])) {
        attributes[field] = next;
        changes.push({ where, now: plain(now), next });
      }
    }
    if (changes.length === 0) return;
    const body = existing
      ? { data: { type, id: existing.id, attributes } }
      : { data: { type, attributes: { ...(language ? { locale: language } : {}), ...attributes }, relationships: { [parent.as]: { data: { type: parent.type, id: parent.id } } } } };
    requests.push({ label, changes, testers, method: existing ? 'PATCH' : 'POST', path: `/v1/${type}${existing ? `/${existing.id}` : ''}`, body });
  };
  const inLanguage = (list, language) => list.find((x) => x.attributes.locale === language);

  one({ type: 'appStoreVersions', label: 'the version', existing: apple.version, fields: { copyright: ['copyright', listing.copyright] } });
  for (const [language, texts] of Object.entries(listing.languages)) {
    const fields = (map) => Object.fromEntries(Object.entries(map).map(([file, field]) => [field, [`${language}/${file}`, texts[file]]]));
    // The page first: with it Apple adds the name in that language by itself, and copies the subtitle of the main language into it.
    const main = !fresh.has(language) ? undefined : inLanguage(apple.names, apple.app.attributes.primaryLocale);
    one({ type: 'appStoreVersionLocalizations', label: `the page in ${language}`, language, existing: inLanguage(apple.pages, language), parent: { as: 'appStoreVersion', type: 'appStoreVersions', id: apple.version.id }, fields: fields(PAGES) });
    one({ type: 'appInfoLocalizations', label: `the name in ${language}`, language, existing: inLanguage(apple.names, language), parent: { as: 'appInfo', type: 'appInfos', id: apple.info.id }, fields: fields(NAMES), main });
  }
  const categories = {};
  const moved = [];
  for (const [as, next] of Object.entries({ primaryCategory: listing.primaryCategory, secondaryCategory: listing.secondaryCategory })) {
    const now = apple.info.relationships?.[as]?.data?.id;
    if (compare(as, now, next)) {
      categories[as] = { data: { type: 'appCategories', id: next } };
      moved.push({ where: as, now: plain(now), next });
    }
  }
  if (moved.length > 0) requests.push({ label: 'the categories', changes: moved, method: 'PATCH', path: `/v1/appInfos/${apple.info.id}`, body: { data: { type: 'appInfos', id: apple.info.id, relationships: categories } } });
  // Apple takes the notes only with a person to call. When that form is empty, the one Nathan filled in for TestFlight is used.
  const contact = CONTACT.some((field) => apple.review?.attributes[field]) ? {} : Object.fromEntries(CONTACT.map((field) => [field, [`review ${field}`, apple.contact[field]]]));
  one({ type: 'appStoreReviewDetails', label: 'the notes for App Review', existing: apple.review, parent: { as: 'appStoreVersion', type: 'appStoreVersions', id: apple.version.id }, fields: { notes: ['review_notes', listing.reviewNotes], ...contact } });
  for (const [language, { description }] of Object.entries(listing.testflight)) {
    one({ type: 'betaAppLocalizations', label: `TestFlight in ${language}`, language, testers: true, existing: inLanguage(apple.testflight, language), parent: { as: 'app', type: 'apps', id: apple.app.id }, fields: { description: [`testflight/${language}`, description] } });
  }
  for (const [number, texts] of Object.entries(listing.builds)) {
    const build = apple.builds[number];
    if (!build) continue;
    for (const [language, text] of Object.entries(texts)) {
      one({ type: 'betaBuildLocalizations', label: `What to Test of build ${number} in ${language}`, language, testers: true, existing: inLanguage(build.languages, language), parent: { as: 'build', type: 'builds', id: build.id }, fields: { whatsNew: [`build ${number}/${language}`, text] } });
    }
  }
  return { requests, clashes };
}

/** Every address is opened before it goes to Apple. One that does not answer with a page stops everything. */
async function deadLinks(listing, fetch = globalThis.fetch) {
  const addresses = new Set(Object.values(listing.languages).flatMap((fields) => WEB.map((field) => fields[field]).filter(Boolean)));
  const dead = await Promise.all(
    [...addresses].map(async (address) => {
      const answer = await fetch(address, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
      return answer?.ok && /text\/html/.test(answer.headers.get('content-type') ?? '') ? null : `${address} (${answer?.status ?? 'no answer'})`;
    }),
  );
  return dead.filter(Boolean);
}

/**
 * Saves the changes one at a time and reads Apple again after each. So it can be cut off anywhere and started again, and
 * something Apple added by itself is never added twice.
 * @param {any} apple
 * @param {any} listing
 * @param {{ before?: object, replace?: string[], seen?: Record<string, string>, testflight?: boolean, remember?: (known: object) => void, tell?: (request: any) => void }} [options]
 */
async function save(apple, listing, { before = {}, replace = [], seen = {}, testflight = false, remember = () => {}, tell = () => {} } = {}) {
  let known = before;
  const allowed = new Set(replace);
  const fresh = new Set();
  const done = [];
  const refused = new Map();
  let last = {};
  for (let left = 60; left > 0; left--) {
    const now = await readApple(apple, listing);
    rightVersion(listing, now.version);
    const { requests, clashes } = plan(listing, now, known, [...allowed], fresh);
    // Replacing was allowed for the words someone saw, not for newer ones.
    for (const c of requests.flatMap((r) => r.changes)) if (allowed.has(c.where) && c.where in seen && c.now !== seen[c.where]) clashes.push(c);
    // Apple said yes and still has the old words. Nobody changed anything.
    const same = clashes.find((c) => c.where in last && c.now === last[c.where]);
    if (same) throw new Error(`Apple took ${same.where} and still shows what was there before. Look in App Store Connect.`);
    if (clashes.length > 0) throw new Error(`Someone changed ${clashes.map((c) => c.where).join(', ')} in App Store Connect. Nothing more was saved.`);
    const next = requests.find((x) => !refused.has(x.label) && (testflight || !x.testers));
    if (!next && refused.size > 0) throw new Error(`Saved ${done.length}. Apple refused the rest:\n${[...refused.values()].join('\n')}`);
    if (!next) return done;
    if (done.includes(next.label)) throw new Error(`Apple took ${next.label} and then shows something else. Look in App Store Connect.`);
    try {
      await apple.change(next.method, next.path, next.body);
    } catch (e) {
      // Apple looked at it and said no. The others can still go. Anything else, such as a lost connection, ends this.
      if (![409, 422].includes(e.status)) throw e;
      refused.set(next.label, `${next.label}: ${e.message}`);
      continue;
    }
    known = { ...known, ...Object.fromEntries(next.changes.map((c) => [c.where, c.next])) };
    last = Object.fromEntries(next.changes.map((c) => [c.where, c.now]));
    for (const c of next.changes) allowed.delete(c.where);
    if (next.path === '/v1/appStoreVersionLocalizations') fresh.add(next.body.data.attributes.locale);
    remember(known);
    done.push(next.label);
    tell(next);
  }
  throw new Error('There were more changes than this tool expects. Run diff.');
}

module.exports = { DRAFT, addresses, isChecked, shown, rightVersion, LIMITS, plain, readListing, faults, readApple, plan, deadLinks, save };
