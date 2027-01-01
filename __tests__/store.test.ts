import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import app from '../app.json';
import eas from '../eas.json';
import { ALLOWED, account, connect, guard, stayPrivate, token } from '../scripts/store/api';
import { DRAFT, LIMITS, addresses, deadLinks, faults, plain, plan, readApple, readListing, save, shown } from '../scripts/store/listing';
import { approved, notThere, sendPictures } from '../scripts/store/pictures';
import { FEELINGS, SENSATIONS } from '../src/domain/vocabulary';

const ROOT = join(__dirname, '..');
const listing = readListing(ROOT);
const APP = listing.appId;

describe('the texts for the stores', () => {
  it('belong to the app that is built here', () => {
    expect([APP, listing.bundleId, listing.version, listing.release]).toEqual([eas.submit.production.ios.ascAppId, app.expo.ios.bundleIdentifier, app.expo.version, app.expo.version]);
  });

  it('fit, have no placeholder and no address that is not one', () => expect(faults(listing)).toEqual([]));

  it('are in the same languages with the same fields', () => {
    expect(Object.keys(listing.languages)).toEqual(['en-US', 'es-MX']);
    expect(Object.keys(listing.languages['es-MX'])).toEqual(Object.keys(listing.languages['en-US']));
    for (const number of Object.keys(listing.builds)) expect(Object.keys(listing.builds[number])).toEqual(['en-US', 'es-MX']);
  });

  const google: [string, Record<string, string>][] = ['en-US', 'es-419'].map((language) => [language, Object.fromEntries(readdirSync(join(ROOT, 'store/google', language)).map((f) => [f.replace('.txt', ''), plain(readFileSync(join(ROOT, 'store/google', language, f), 'utf8'))]))]);

  it('fit at Google too, and say the same as at Apple', () => {
    for (const [, fields] of google) {
      expect(Object.keys(fields)).toEqual(['full_description', 'short_description', 'title']);
      for (const [field, text] of Object.entries(fields)) {
        const [limit, count] = LIMITS[field as 'title'];
        expect(count(text)).toBeLessThanOrEqual(limit);
      }
    }
    // Android keeps check-ins out of its cloud backup, so its page has no word about one.
    const withoutBackup = (text: string) => text.replace(', or in a backup of your device', '').replace(', o en una copia de seguridad de tu dispositivo', '');
    expect(google.map(([, f]) => f.full_description)).toEqual(Object.values(listing.languages).map((f) => withoutBackup(f.description)));
  });

  it('count the words as they are', () => {
    for (const { description } of Object.values(listing.languages)) expect(description).toMatch(new RegExp(`\\b${FEELINGS.length} \\p{L}+ (?:and|y) ${SENSATIONS.length}\\b`, 'u'));
  });

  it('are written the way everything here is', () => {
    const all = [...Object.values(listing.languages).flatMap((f) => Object.values(f)), ...google.flatMap(([, f]) => Object.values(f)), listing.reviewNotes].join('\n');
    expect(all).not.toMatch(/[\u2013\u2014!\u00a1]|\p{Emoji_Presentation}/u);
    expect(all).not.toMatch(/Feelings Wheel|\b(?:cure|heal|proven|clinically|best|therapist-approved)\b/i);
  });

  it('notice what is wrong', () => {
    const wrong = (fields: object) => faults({ ...listing, languages: { 'en-US': { name: 'A name', description: 'x', keywords: 'one,two', ...fields } } });
    expect(wrong({})).toEqual([]);
    expect(wrong({ name: 'x'.repeat(31) })).toHaveLength(1);
    // 50 letters and 100 bytes fit. One more letter does not.
    expect(wrong({ keywords: 'ñ'.repeat(50) })).toEqual([]);
    expect(wrong({ keywords: 'ñ'.repeat(51) })).toHaveLength(1);
    expect(wrong({ keywords: 'one, two' })).toHaveLength(1);
    expect(wrong({ support_url: 'Write to CONTACT EMAIL' })).toHaveLength(2);
    expect(wrong({ support_url: 'http://somewhere.app/' })).toHaveLength(1);
    expect(wrong({ support_url: 'https://example.com/help' })).toHaveLength(1);
    expect(wrong({ description: '' })).toEqual(['en-US/description is empty.']);
  });
});

it('opens every address first', async () => {
  const at = (support_url: string) => ({ ...listing, languages: { 'en-US': { support_url } } });
  const site = (ok: boolean, type: string) => async () => ({ ok, status: ok ? 200 : 404, headers: new Headers({ 'content-type': type }) }) as Response;
  expect(await deadLinks(at('https://a.app'), site(true, 'text/html'))).toEqual([]);
  expect(await deadLinks(at('https://a.app'), site(false, 'text/html'))).toEqual(['https://a.app (404)']);
  expect(await deadLinks(at('https://a.app'), site(true, 'application/json'))).toHaveLength(1);
  expect(await deadLinks(at('https://a.app'), async () => Promise.reject(new Error('gone')))).toEqual(['https://a.app (no answer)']);
});

describe('what the tool may do at Apple', () => {
  const body = (type: string, more: object = {}, id?: string) => ({ data: { type, ...(id ? { id } : {}), ...more } });

  it('is a short list without anything that releases, sells, deletes or hands out', () => {
    expect(Object.keys(ALLOWED).filter((rule) => !/^(POST|PATCH) /.test(rule))).toEqual([]);
    expect(Object.keys(ALLOWED).join(' ')).not.toMatch(/submission|price|availab|agreement|tester|group|release|user|certificate|profile|ageRating|encryption|accessibility|apps\b/i);
  });

  it.each([
    ['DELETE', '/v1/appStoreVersionLocalizations/1', body('appStoreVersionLocalizations', {}, '1')],
    ['POST', '/v1/reviewSubmissions', body('reviewSubmissions')],
    ['POST', '/v1/appStoreVersionReleaseRequests', body('appStoreVersionReleaseRequests')],
    ['POST', '/v1/betaAppReviewSubmissions', body('betaAppReviewSubmissions')],
    ['PATCH', `/v1/apps/${APP}`, body('apps', { attributes: { bundleId: 'x' } }, APP)],
    ['PATCH', '/v1/appStoreVersions/1', body('appStoreVersions', { attributes: { releaseType: 'MANUAL' } }, '1')],
    ['PATCH', '/v1/appStoreVersions/1', body('appStoreVersions', { relationships: { build: { data: null } } }, '1')],
    ['PATCH', '/v1/appStoreReviewDetails/1', body('appStoreReviewDetails', { attributes: { demoAccountPassword: 'x' } }, '1')],
    ['PATCH', '/v1/appInfos/1/relationships/primaryCategory', body('appInfos', {}, '1')],
    ['PATCH', '/v1/appStoreVersions/1', body('appStoreVersions', { attributes: { copyright: 'x' } }, '2')],
    ['PATCH', '/v1/appStoreVersions/1?x=1', body('appStoreVersions', { attributes: { copyright: 'x' } }, '1')],
    ['POST', '/v1/betaAppLocalizations', { ...body('betaAppLocalizations'), included: [] }],
  ])('refuses %s %s', (method, path, what) => expect(() => guard(method, path, what)).toThrow(/This tool never|more in this request/));

  it('lets a change of a text through', () => {
    expect(() => guard('PATCH', '/v1/appStoreVersions/1', body('appStoreVersions', { attributes: { copyright: 'x' } }, '1'))).not.toThrow();
  });
});

describe('the key', () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  let folder: string;
  const config = { keyId: 'ABCDE12345', issuerId: '11111111-2222-3333-4444-555555555555', keyFile: 'made-up.p8' };
  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'store-key-'));
    writeFileSync(join(folder, 'made-up.p8'), pair.privateKey.export({ type: 'pkcs8', format: 'pem' }));
    writeFileSync(join(folder, 'config.json'), JSON.stringify(config));
  });
  afterAll(() => rmSync(folder, { recursive: true }));

  it('signs a token Apple can check, good for 15 minutes', () => {
    const [head, claims, signature] = token(account(folder), 1000).split('.');
    const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString());
    expect(read(head)).toEqual({ alg: 'ES256', kid: config.keyId, typ: 'JWT' });
    expect(read(claims)).toEqual({ iss: config.issuerId, iat: 1000, exp: 1900, aud: 'appstoreconnect-v1' });
    expect(verify('sha256', Buffer.from(`${head}.${claims}`), { key: createPublicKey(pair.privateKey), dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))).toBe(true);
  });

  it('is never in a message, also when the file is something else', () => {
    writeFileSync(join(folder, 'other.p8'), 'very private words');
    expect(() => token({ ...config, keyPath: join(folder, 'other.p8') })).toThrow(/^(?!.*very private words)/);
    expect(() => account(join(folder, 'nowhere'))).toThrow(/config\.json/);
  });

  const answer = (status: number, json: unknown = {}, headers = {}) => new Response(JSON.stringify(json), { status, headers });
  const client = (answers: (Response | Error)[]) => {
    const calls: [string, RequestInit][] = [];
    const fetch = async (url: URL | string, init: RequestInit) => {
      calls.push([String(url), init]);
      const next = answers.shift()!;
      if (next instanceof Error) throw next;
      return next;
    };
    return { calls, apple: connect(account(folder), { fetch: fetch as typeof globalThis.fetch, pause: async () => undefined }) };
  };

  it('goes to Apple only, and not along with a picture', async () => {
    const { apple, calls } = client([answer(200), answer(200)]);
    await expect(apple.get('https://elsewhere.app/v1/apps')).rejects.toThrow(/Not Apple/);
    const part = { method: 'PUT', url: 'https://store-030.blobstore.apple.com/x', requestHeaders: [{ name: 'Content-Type', value: 'image/png' }] };
    await expect(apple.part({ ...part, url: 'https://notapple.com/x' }, Buffer.from('a'))).rejects.toThrow(/does not trust/);
    await apple.part(part, Buffer.from('a'));
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls[0][1].headers)).not.toMatch(/bearer/i);
  });

  it('tries a read again, and never makes a new thing twice', async () => {
    const reading = client([answer(503), new TypeError('lost'), answer(429, {}, { 'retry-after': '1' }), answer(200, { data: 1 })]);
    expect(await reading.apple.get('/v1/apps/1')).toEqual({ data: 1 });
    const fresh = { data: { type: 'betaAppLocalizations', attributes: { locale: 'es-MX' }, relationships: { app: { data: { type: 'apps', id: '1' } } } } };
    for (const trouble of [answer(503), new TypeError('lost')]) {
      const making = client([trouble]);
      await expect(making.apple.change('POST', '/v1/betaAppLocalizations', fresh)).rejects.toThrow();
      expect(making.calls).toHaveLength(1);
    }
  });

  it('passes on why Apple refused, reads every page, and knows nothing from an error', async () => {
    const { apple } = client([
      answer(409, { errors: [{ code: 'ENTITY_ERROR', detail: 'Too long', source: { pointer: '/data/attributes/name' } }] }),
      answer(200, { data: [1], links: { next: 'https://api.appstoreconnect.apple.com/v1/apps?cursor=2' } }),
      answer(200, { data: [2], links: {} }),
      answer(404, { errors: [] }),
      answer(403, { errors: [] }),
    ]);
    await expect(apple.get('/v1/apps/1')).rejects.toThrow(/409[\s\S]*Too long \(\/data\/attributes\/name\)/);
    expect((await apple.all('/v1/apps')).data).toEqual([1, 2]);
    expect(await apple.maybe('/v1/apps/1')).toBeNull();
    await expect(apple.maybe('/v1/apps/1')).rejects.toThrow(/403/);
  });
});

type Thing = { type: string; id: string; attributes: Record<string, unknown>; relationships?: Record<string, { data?: { id: string } }> };

/** A small Apple: it keeps what it is given, and adds the name by itself when a page is made, with the English subtitle, as Apple does. */
function madeUpApple({ bundleId = listing.bundleId, state = 'PREPARE_FOR_SUBMISSION' } = {}) {
  const things: Thing[] = [
    { type: 'apps', id: APP, attributes: { bundleId, primaryLocale: 'en-US' } },
    { type: 'appInfos', id: 'info', attributes: { state }, relationships: { primaryCategory: { data: { id: 'LIFESTYLE' } } } },
    { type: 'appStoreVersions', id: 'version', attributes: { appVersionState: state, versionString: '1.0.0', copyright: null } },
    { type: 'appStoreVersionLocalizations', id: 'page', attributes: { locale: 'en-US', description: 'Written by hand', keywords: null } },
    { type: 'appInfoLocalizations', id: 'name', attributes: { locale: 'en-US', name: 'Somatic Canvas', subtitle: null } },
    { type: 'betaAppReviewDetails', id: 'tested', attributes: { contactFirstName: 'Sam', contactLastName: 'Lee', contactEmail: 'sam@lee.test', contactPhone: '+1 555 0100' } },
    { type: 'builds', id: 'b3', attributes: { version: '3' } },
  ];
  const reads: string[] = [];
  const writes: [string, string, { data: Thing }][] = [];
  const of = (type: string) => things.filter((x) => x.type === type);
  const api = {
    get: async (path: string) => ({ data: things.find((x) => path.endsWith(`/${x.id}`))! }),
    all: async (path: string) => {
      reads.push(path);
      return { data: structuredClone(of(path.split('?')[0].split('/').pop()!)), included: [] };
    },
    maybe: async (path: string) => structuredClone(of(`${path.split('/').pop()}s`)[0]) ?? null,
    change: async (method: string, path: string, body: { data: Thing }) => {
      guard(method, path, body);
      writes.push([method, path, structuredClone(body)]);
      const found = things.find((x) => x.id === body.data.id);
      if (found) {
        Object.assign(found.attributes, body.data.attributes);
        found.relationships = { ...found.relationships, ...body.data.relationships };
      } else things.push({ ...structuredClone(body.data), id: `new${things.length}` });
      if (method === 'POST' && body.data.type === 'appStoreVersionLocalizations') things.push({ type: 'appInfoLocalizations', id: 'by-apple', attributes: { ...of('appInfoLocalizations')[0].attributes, locale: body.data.attributes.locale } });
    },
  };
  return { api, writes, reads, of, things };
}
const all = { ...listing, builds: { 3: listing.builds[3], 99: listing.builds[3] } };

describe('saving', () => {
  it('stops at another app, and when the page is in review', async () => {
    await expect(readApple(madeUpApple({ bundleId: 'com.someone.else' }).api, listing)).rejects.toThrow(/Nothing was changed/);
    await expect(readApple(madeUpApple({ state: 'IN_REVIEW' }).api, listing)).rejects.toThrow(/0 drafts/);
  });

  it('leaves what a person wrote, until it is named', async () => {
    const { api, writes } = madeUpApple();
    const now = await readApple(api, all);
    expect(plan(all, now).clashes.map((c) => c.where)).toEqual(['en-US/description', 'primaryCategory']);
    await expect(save(api, all, { testflight: true })).rejects.toThrow(/en-US\/description/);
    expect(writes).toEqual([]);
    // Our own older text is not a person's.
    expect(plan(all, now, { 'en-US/description': 'Written by hand\r\n' }).clashes.map((c) => c.where)).toEqual(['primaryCategory']);
  });

  it('saves every field once, skips a build that is not there, and has nothing left to do after', async () => {
    const { api, writes, of } = madeUpApple();
    let known = {};
    const replace = ['en-US/description', 'primaryCategory'];
    const done = await save(api, all, { testflight: true, replace, remember: (k: object) => (known = k) });
    expect(new Set(done).size).toBe(done.length);
    expect(of('appInfoLocalizations').map((x) => [x.attributes.locale, x.attributes.subtitle])).toEqual([['en-US', 'The Art of Feeling'], ['es-MX', 'El arte de sentir']]);
    expect(of('appStoreVersionLocalizations')).toHaveLength(2);
    expect(of('betaBuildLocalizations').map((x) => x.attributes.locale)).toEqual(['en-US', 'es-MX']);
    expect(of('appInfos')[0].relationships!.primaryCategory.data!.id).toBe('HEALTH_AND_FITNESS');
    const count = writes.length;
    expect(await save(api, all, { testflight: true, before: known })).toEqual([]);
    expect(writes).toHaveLength(count);
  });

  it('never empties a field, and a person may change one afterwards', async () => {
    const { api, of } = madeUpApple();
    let known = {};
    await save(api, all, { testflight: true, replace: ['en-US/description', 'primaryCategory'], remember: (k: object) => (known = k) });
    of('appStoreVersionLocalizations')[0].attributes.supportUrl = 'https://put.there.by.hand';
    of('appStoreVersions')[0].attributes.copyright = '2027 Nathan Nicholas';
    const { requests, clashes } = plan(all, await readApple(api, all), known);
    expect([requests, clashes.map((c) => c.where)]).toEqual([[], ['copyright']]);
  });

  it('goes on after it was cut off', async () => {
    const { api, of } = madeUpApple();
    const change = api.change;
    let left = 3;
    api.change = async (...args) => (left-- > 0 ? change(...args) : Promise.reject(new Error('lost')));
    let known = {};
    const options = { testflight: true, replace: ['en-US/description', 'primaryCategory'], remember: (k: object) => (known = k) };
    await expect(save(api, all, options)).rejects.toThrow('lost');
    api.change = change;
    await save(api, all, { ...options, before: known });
    expect(of('appStoreVersionLocalizations')).toHaveLength(2);
    expect(plan(all, await readApple(api, all), known)).toEqual({ requests: [], clashes: [] });
  });
});

it('goes past what Apple refuses, says so, and gives the notes a person to call', async () => {
  const { api, of } = madeUpApple();
  const change = api.change;
  api.change = async (method, path, body) => (path.includes('betaAppLocalizations') ? Promise.reject(Object.assign(new Error('No'), { status: 409 })) : change(method, path, body));
  await expect(save(api, all, { testflight: true, replace: ['en-US/description', 'primaryCategory'] })).rejects.toThrow(/TestFlight in en-US: No[\s\S]*TestFlight in es-MX: No/);
  expect(of('betaBuildLocalizations')).toHaveLength(2);
  expect(of('appStoreReviewDetails')[0].attributes).toMatchObject({ contactFirstName: 'Sam', notes: listing.reviewNotes });
});

describe('the screenshots', () => {
  const picture = (width: number, height: number, color = 2) => {
    const bytes = Buffer.alloc(40);
    bytes.write('\x89PNG\r\n\x1a\n', 'latin1');
    bytes.write('IHDR', 12, 'latin1');
    bytes.writeUInt32BE(width, 16);
    bytes.writeUInt32BE(height, 20);
    bytes[25] = color;
    return bytes;
  };
  let root: string;
  const list = (bytes: Buffer, more: object = {}, native = true, times = 1) => {
    writeFileSync(join(root, 'one.png'), bytes);
    const one = { language: 'en-US', device: 'iphone', file: 'one.png', sha256: createHash('sha256').update(bytes).digest('hex'), ...more };
    writeFileSync(join(root, 'store/apple/screenshots.json'), JSON.stringify({ native, pictures: Array(times).fill(one) }));
  };
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'store-pictures-'));
    mkdirSync(join(root, 'store/apple'), { recursive: true });
  });
  afterAll(() => rmSync(root, { recursive: true }));

  it('go only as they were approved, from a real phone, in the right size', () => {
    list(picture(1320, 2868));
    expect(approved(root)).toHaveLength(1);
    const refused: [Parameters<typeof list>, RegExp][] = [
      [[picture(1320, 2868), { sha256: 'x' }], /not the picture that was approved/],
      [[picture(1320, 2868), {}, false], /not marked as taken/],
      [[picture(1290, 2796)], /1290 by 2796/],
      [[picture(1320, 2868, 6)], /clear parts/],
      [[picture(1320, 2868), { device: 'ipad' }], /2752 by 2064/],
      [[picture(1320, 2868), {}, true, 11], /more than 10/],
    ];
    for (const [args, why] of refused) {
      list(...args);
      expect(() => approved(root)).toThrow(why);
    }
  });

  const now = { app: { id: APP }, version: { id: 'version', attributes: { versionString: '1.0.0' } }, pages: [{ id: 'page', attributes: { locale: 'en-US' } }] };
  const two = ['a', 'b'].map((x) => ({ language: 'en-US', place: 'en-US/iphone', group: 'IPHONE', bytes: Buffer.from('12345'), fileName: `${x}.png`, referenceName: `en-US/iphone/${x}` }));
  const shelf = () => {
    const calls: [string, string, { data: Thing }][] = [];
    const parts: string[] = [];
    return {
      calls,
      parts,
      part: async (_: unknown, bytes: Buffer) => void parts.push(bytes.toString()),
      get: async () => ({ data: { id: 'a', attributes: { state: 'PREPARE_FOR_SUBMISSION', appVersionState: 'PREPARE_FOR_SUBMISSION', versionString: '1.0.0' } } }),
      change: async (method: string, path: string, body: { data: Thing }) => {
        guard(method, path, body);
        calls.push([method, path.split('/')[2], body]);
        const state = method === 'PATCH' ? 'COMPLETE' : 'AWAITING_UPLOAD';
        return { data: { id: body.data.id ?? `id${calls.length}`, attributes: { ...body.data.attributes, state, uploadOperations: [{ offset: 0, length: 3 }, { offset: 3, length: 2 }] } } };
      },
    };
  };
  const pause = async () => undefined;

  it('are sent in parts, placed and put in order', async () => {
    const apple = shelf();
    expect(await sendPictures(apple, listing, now, two, { library: 'l', images: [], placements: {} }, { upload: true, pause })).toBe(2);
    expect(apple.parts).toEqual(['123', '45', '123', '45']);
    expect(apple.calls.map(([method, type]) => `${method} ${type}`)).toEqual([...Array(2).fill(['POST appAssetLibraryImages', 'PATCH appAssetLibraryImages', 'POST appAssetLibraryPlacements']).flat(), 'POST appAssetLibraryPlacementOrderingRequests']);
  });

  it('are not sent without the word for it, twice, or beside pictures of someone else', async () => {
    const images = two.map((p) => ({ id: p.fileName, attributes: { referenceName: p.referenceName, state: 'COMPLETE' } }));
    const placed = (id: string) => ({ id: `on-${id}`, attributes: { placementGroup: 'IPHONE' }, relationships: { image: { data: { id } } } });
    const apple = shelf();
    await sendPictures(apple, listing, now, two, { library: 'l', images: [], placements: {} }, { pause });
    expect(apple.calls).toEqual([]);
    expect(await sendPictures(apple, listing, now, two, { library: 'l', images, placements: { 'en-US': images.map((x) => placed(x.id)) } }, { upload: true, pause })).toBe(0);
    expect(apple.calls.map(([, type]) => type)).toEqual(['appAssetLibraryPlacementOrderingRequests']);
    await expect(sendPictures(apple, listing, now, two, { library: 'l', images, placements: { 'en-US': [placed('by hand')] } }, { upload: true, pause })).rejects.toThrow(/deletes nothing/);
  });
});

it('waits for Nathan, stays out of a phone build and out of every workflow', () => {
  const files = ['scripts/store.mjs', 'scripts/store/api.js', 'store/apple/en-US/name.txt', 'store/apple/screenshots.json', '__tests__/store.test.ts'];
  // The list is a module that Node reads by itself.
  const ask = `import { needsNathan } from ${JSON.stringify(pathToFileURL(join(ROOT, 'scripts/demo/assemble.mjs')).href)}; console.log(JSON.stringify(${JSON.stringify(files)}.filter((f) => !needsNathan(f))))`;
  expect(JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', ask], { encoding: 'utf8' }))).toEqual([]);
  const held = execFileSync('git', ['check-ignore', '--no-index', '--stdin', '-v'], { cwd: ROOT, input: 'AuthKey_ABC.p8\nstore/AuthKey_ABC.p8\n', encoding: 'utf8' });
  expect(held.trim().split('\n')).toHaveLength(2);
  expect(readFileSync(join(ROOT, '.easignore'), 'utf8').split(/\r?\n/)).toContain('/store');
  for (const file of readdirSync(join(ROOT, '.github/workflows'))) expect(readFileSync(join(ROOT, '.github/workflows', file), 'utf8')).not.toMatch(/scripts\/store|run store|appstoreconnect/i);
});

describe('what a person did at Apple', () => {
  const set = (list: any[], locale: string, field: string, value: unknown) => {
    list.find((x) => x.attributes.locale === locale).attributes[field] = value;
  };
  const saved = async () => {
    const { api, of } = madeUpApple();
    let known = {};
    await save(api, all, { replace: ['en-US/description', 'primaryCategory'], testflight: true, remember: (k: object) => (known = k) });
    return { api, of, known };
  };

  it('stays when they emptied a field, or wrote the English words on the Spanish page', async () => {
    const { api, of, known } = await saved();
    set(of('appStoreVersionLocalizations'), 'en-US', 'promotionalText', null);
    set(of('appInfoLocalizations'), 'es-MX', 'subtitle', 'The Art of Feeling');
    const { requests, clashes } = plan(all, await readApple(api, all), known);
    expect(requests).toEqual([]);
    expect(clashes.map((c: any) => c.where)).toEqual(['en-US/promotional_text', 'es-MX/subtitle']);
  });

  it('is not replaced by a permission given for other words', async () => {
    const { api, of, known } = await saved();
    set(of('appStoreVersionLocalizations'), 'en-US', 'description', 'Newer words.');
    await expect(save(api, all, { before: known, replace: ['en-US/description'], seen: { 'en-US/description': 'Words someone saw.' } })).rejects.toThrow(/en-US\/description/);
    expect(of('appStoreVersionLocalizations')[0].attributes.description).toBe('Newer words.');
  });

  it('leaves what testers read alone until it is asked for', async () => {
    const { api, of } = madeUpApple();
    await save(api, all, { replace: ['en-US/description', 'primaryCategory'] });
    expect(of('betaBuildLocalizations').concat(of('betaAppLocalizations')).filter((x: any) => x.attributes.locale === 'es-MX')).toEqual([]);
  });
});

describe('only the release it is for', () => {
  const other = (versionString: string) => {
    const apple = madeUpApple();
    apple.of('appStoreVersions')[0].attributes.versionString = versionString;
    return apple;
  };

  it.each(['1.0', '1.0.1', '2.0.0'])('writes nothing to a draft of version %s, and leaves its number', async (number) => {
    const { api, writes, of } = other(number);
    await expect(save(api, all, { testflight: true, replace: ['en-US/description', 'primaryCategory'] })).rejects.toThrow(/Nothing was changed/);
    await expect(sendPictures(api, all, await readApple(api, all), [], { images: [], placements: {} }, { upload: true })).rejects.toThrow(/Nothing was changed/);
    expect(writes).toEqual([]);
    expect(of('appStoreVersions')[0].attributes.versionString).toBe(number);
  });

  it('stops when the app has moved on and the release has not', async () => {
    const { api, writes } = madeUpApple();
    await expect(save(api, { ...all, version: '1.1.0' })).rejects.toThrow(/Nothing was changed/);
    expect(writes).toEqual([]);
  });

  it('cannot change a version number at all', () =>
    expect(() => guard('PATCH', '/v1/appStoreVersions/version', { data: { type: 'appStoreVersions', id: 'version', attributes: { versionString: '1.0.0' } } })).toThrow(/never changes versionString/));
});

describe('what stays private', () => {
  it('keeps its backups out of git and out of cloud folders', () => {
    expect(() => stayPrivate(join(ROOT, '.appstoreconnect'))).toThrow(/inside the git repository/);
    expect(() => stayPrivate('C:/Users/someone/OneDrive/.appstoreconnect')).toThrow(/cloud/);
    const ignored = execFileSync('git', ['check-ignore', '.appstoreconnect/backups/1.json', 'saved-6854237732.json', 'AuthKey_X.p8'], { cwd: ROOT, encoding: 'utf8' });
    expect(ignored.trim().split('\n')).toHaveLength(3);
  });

  it('holds the website and the email back until both were checked', () => {
    const site = { address: 'https://a.example', email: 'a@a.example' };
    const { address, email } = site;
    // Each alone is not enough, and neither is a yes given to an older address or email.
    for (const checked of [undefined, {}, { address }, { email }, { address, email: 'old@a.example' }, { address: 'https://old.example', email }, { address: true, email: true }]) expect(addresses({ ...site, checked }, 'en-US')).toEqual({});
    expect(addresses({ address, checked: { address } }, 'en-US')).toEqual({});
    expect(addresses({ ...site, checked: { address, email } }, 'es-MX')).toEqual({ privacy_policy_url: 'https://a.example/es/privacy/', support_url: 'https://a.example/es/support/', marketing_url: 'https://a.example/es/' });
  });
});

it('stops before the next pictures when the draft becomes another version', async () => {
  const calls: string[] = [];
  const api = { get: async () => ({ data: { attributes: { versionString: '2.0.0' } } }), change: async (method: string) => void calls.push(method) };
  const now = { app: { id: APP }, version: { id: 'version', attributes: { versionString: '1.0.0' } }, pages: [{ id: 'page', attributes: { locale: 'en-US' } }] };
  const one = [{ language: 'en-US', place: 'en-US/iphone', group: 'IPHONE', bytes: Buffer.from('1'), fileName: 'a.png', referenceName: 'a' }];
  await expect(sendPictures(api, listing, now, one, { library: 'l', images: [], placements: {} }, { upload: true })).rejects.toThrow(/2\.0\.0.*Nothing was changed/);
  expect(calls).toEqual([]);
});

describe('the way to Apple', () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  let folder: string;
  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'store-way-'));
    writeFileSync(join(folder, 'made-up.p8'), pair.privateKey.export({ type: 'pkcs8', format: 'pem' }));
    writeFileSync(join(folder, 'config.json'), JSON.stringify({ keyId: 'ABCDE12345', issuerId: '11111111-2222-3333-4444-555555555555', keyFile: 'made-up.p8' }));
  });
  afterAll(() => rmSync(folder, { recursive: true }));
  const client = (status = 200, json: unknown = {}) => {
    const calls: [string, RequestInit][] = [];
    const fetch = async (url: URL | string, init: RequestInit) => {
      calls.push([String(url), init]);
      return new Response(JSON.stringify(json), { status });
    };
    return { calls, apple: connect(account(folder), { fetch: fetch as typeof globalThis.fetch, pause: async () => undefined }) };
  };
  const copyright = { data: { type: 'appStoreVersions', id: '1', attributes: { copyright: 'x' } } };

  it('asks the list before every change, so a forbidden one never leaves the computer', async () => {
    const { apple, calls } = client();
    for (const [method, path, type] of [['POST', '/v1/reviewSubmissions', 'reviewSubmissions'], ['POST', '/v1/appStoreVersionReleaseRequests', 'appStoreVersionReleaseRequests'], ['DELETE', '/v1/appStoreVersions/1', 'appStoreVersions']]) {
      await expect(apple.change(method, path, { data: { type } })).rejects.toThrow(/This tool never/);
    }
    expect(calls).toEqual([]);
  });

  it('follows no one to another address, with the key or with a picture', async () => {
    const { apple, calls } = client();
    await apple.get('/v1/apps/1');
    await apple.change('PATCH', '/v1/appStoreVersions/1', copyright);
    const part = { method: 'PUT', url: 'https://store-030.blobstore.apple.com/x', requestHeaders: [] };
    await apple.part(part, Buffer.from('a'));
    expect(calls.map(([, init]) => init.redirect)).toEqual(['error', 'error', 'error']);
    await expect(apple.part({ ...part, url: 'http://store-030.blobstore.apple.com/x' }, Buffer.from('a'))).rejects.toThrow(/does not trust/);
    await expect(apple.part({ ...part, method: 'POST' }, Buffer.from('a'))).rejects.toThrow(/does not trust/);
    expect(calls).toHaveLength(3);
  });

  it('leaves out what Apple quotes about the person to call', async () => {
    const { apple } = client(409, { errors: [{ code: 'BAD_PHONE', detail: 'The number +1 555 0100 is wrong' }] });
    await expect(apple.change('PATCH', '/v1/appStoreReviewDetails/1', { data: { type: 'appStoreReviewDetails', id: '1', attributes: { contactPhone: 'x' } } })).rejects.toThrow(/^(?!.*555 0100)[^]*BAD_PHONE(?![^]*555 0100)/);
    expect(shown('review contactPhone', '+1 555 0100')).not.toMatch(/555/);
    expect(shown('review contactPhone', '')).not.toMatch(/555/);
    expect(shown('copyright', '2027')).toBe('2027');
  });

  it('keeps the key out of cloud folders and other computers, also when only the key is there', () => {
    for (const place of ['C:/Users/someone/Nextcloud/x', 'C:/Users/someone/Box/x', 'G:/My Drive/x', '//server/share/x', '\\\\server\\share\\x']) expect(() => stayPrivate(place)).toThrow(/cloud|another computer/);
    // A name that only begins like one of them. In the folder for temporary files, because elsewhere a path for Windows is a folder of this repository.
    expect(() => stayPrivate(join(tmpdir(), 'Boxes/x'))).not.toThrow();
    const home = mkdtempSync(join(tmpdir(), 'store-home-'));
    const cloud = join(home, 'OneDrive');
    mkdirSync(cloud);
    writeFileSync(join(home, 'config.json'), JSON.stringify({ keyId: 'ABCDE12345', issuerId: '11111111-2222-3333-4444-555555555555', keyFile: 'OneDrive/made-up.p8' }));
    expect(() => account(home)).toThrow(/cloud/);
    // A link with a harmless name that leads into it.
    symlinkSync(cloud, join(home, 'private'), 'junction');
    expect(() => stayPrivate(join(home, 'private'))).toThrow(/cloud/);
    rmSync(join(home, 'private'), { recursive: true });
    rmSync(home, { recursive: true });
  });
});

describe('the one draft', () => {
  it('is in a state where nobody is reviewing it and nobody has it', () => {
    expect(DRAFT).toEqual(['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY']);
  });

  it('is for the iPhone, and is the only one', async () => {
    const { api, reads, things } = madeUpApple();
    await readApple(api, all);
    expect(reads.find((path) => path.includes('/appStoreVersions?'))).toContain('filter[platform]=IOS');
    things.push({ type: 'appStoreVersions', id: 'second', attributes: { appVersionState: 'PREPARE_FOR_SUBMISSION', versionString: '1.0.0' } });
    await expect(readApple(api, all)).rejects.toThrow(/2 drafts/);
  });

  it('has its own builds, each number once', async () => {
    const { api, reads, things } = madeUpApple();
    await readApple(api, all);
    expect(reads.find((path) => path.startsWith('/v1/builds?'))).toMatch(new RegExp(`filter\\[preReleaseVersion\\.version\\]=${listing.release}&filter\\[preReleaseVersion\\.platform\\]=IOS`));
    things.push({ type: 'builds', id: 'other', attributes: { version: '3' } });
    await expect(readApple(api, all)).rejects.toThrow(/two builds with the number 3/);
  });

  it('is read again after a save, and says so when Apple still has the old words or other ones', async () => {
    for (const [answer, why] of [[null, /still shows what was there before/], ['Something else', /Someone changed copyright/]] as const) {
      const { api, of } = madeUpApple();
      const { change } = api;
      api.change = async (method, path, body) => {
        await change(method, path, body);
        if (path.startsWith('/v1/appStoreVersions/')) of('appStoreVersions')[0].attributes.copyright = answer;
      };
      await expect(save(api, all, { replace: ['en-US/description', 'primaryCategory'] })).rejects.toThrow(why);
    }
    // Words a person allowed to be replaced, which Apple then puts back.
    const { api, of } = madeUpApple();
    const { change } = api;
    of('appStoreVersions')[0].attributes.copyright = 'Theirs';
    api.change = async (method, path, body) => {
      await change(method, path, body);
      if (path.startsWith('/v1/appStoreVersions/')) of('appStoreVersions')[0].attributes.copyright = 'Theirs';
    };
    await expect(save(api, all, { replace: ['en-US/description', 'primaryCategory', 'copyright'] })).rejects.toThrow(/still shows what was there before/);
  });
});

describe('an address that is not checked', () => {
  it('cannot come in by hand', () => {
    const root = mkdtempSync(join(tmpdir(), 'store-texts-'));
    cpSync(join(ROOT, 'store'), join(root, 'store'), { recursive: true });
    cpSync(join(ROOT, 'app.json'), join(root, 'app.json'));
    expect(Object.keys(readListing(root).languages)).toEqual(['en-US', 'es-MX']);
    writeFileSync(join(root, 'store/apple/en-US/support_url.txt'), 'https://a.example/');
    expect(() => readListing(root)).toThrow(/support_url/);
    rmSync(root, { recursive: true });
  });

  it('cannot hide in a text', () => {
    const site = { address: 'https://a.example', email: 'help@b.example' };
    const at = (reviewNotes: string, checked = {}) => faults({ ...listing, site: { ...site, checked }, reviewNotes });
    expect(at('See A.example/help or write to help@b.example')).toHaveLength(2);
    expect(at('See a.example', { address: site.address })).toEqual([]);
    expect(at('Nothing of it')).toEqual([]);
  });
});

it('stops in the middle of the pictures once the version goes to review, and looks for them afterwards', async () => {
  const picture = (x: string) => ({ language: 'en-US', place: 'en-US/iphone', group: 'IPHONE', bytes: Buffer.from('1'), fileName: `${x}.png`, referenceName: x });
  const now = { app: { id: APP }, version: { id: 'version', attributes: { versionString: '1.0.0' } }, pages: [{ id: 'page', attributes: { locale: 'en-US' } }] };
  // After how many looks at the version it is no longer a draft, and what had gone out by then.
  for (const [draftFor, sent] of [[0, []], [1, ['POST']], [2, ['POST', 'part']], [3, ['POST', 'part', 'PATCH']], [4, ['POST', 'part', 'PATCH', 'POST']]] as const) {
    const calls: string[] = [];
    let looks = 0;
    const api = {
      get: async () => ({ data: { attributes: { versionString: '1.0.0', appVersionState: looks++ < draftFor ? 'PREPARE_FOR_SUBMISSION' : 'WAITING_FOR_REVIEW' } } }),
      part: async () => void calls.push('part'),
      change: async (method: string) => {
        calls.push(method);
        return { data: { id: 'i', attributes: { state: method === 'POST' ? 'AWAITING_UPLOAD' : 'COMPLETE', uploadOperations: [{ offset: 0, length: 1 }] } } };
      },
    };
    await expect(sendPictures(api, listing, now, [picture('a')], { library: 'l', images: [], placements: {} }, { upload: true })).rejects.toThrow(/WAITING_FOR_REVIEW/);
    expect(calls).toEqual(sent);
  }
  const state = { images: [{ id: '1', attributes: { referenceName: 'a' } }], placements: { 'en-US': [{ attributes: { placementGroup: 'IPHONE' }, relationships: { image: { data: { id: '1' } } } }] } };
  expect(notThere([picture('a'), picture('b')], state)).toEqual(['en-US/iphone b.png']);
});
