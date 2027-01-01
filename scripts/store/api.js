// Talks to App Store Connect, and only about the draft of the store page and the texts in TestFlight.
//
// ALLOWED is the whole of what it can change. Sending the app to review, releasing it, prices, countries, agreements, testers,
// builds and deleting anything are not in it, so no mistake in the rest of this tool can reach them.
const { Buffer } = require('node:buffer');
const { createPrivateKey, sign } = require('node:crypto');
const { existsSync, readFileSync, realpathSync } = require('node:fs');
const { homedir } = require('node:os');
const { dirname, join, resolve } = require('node:path');

const HOME = join(homedir(), '.appstoreconnect');
const APPLE = 'https://api.appstoreconnect.apple.com';

/** Who App Review may call. Apple takes no notes without it. Only ever copied from TestFlight's form to the store's (listing.js). */
const CONTACT = ['contactFirstName', 'contactLastName', 'contactEmail', 'contactPhone'];

/** What may be changed: the kind of thing, how, and which of its fields. Apple's names, from its API description 4.6.1. */
const ALLOWED = {
  'PATCH appInfos': { attributes: [], relationships: ['primaryCategory', 'secondaryCategory'] },
  'POST appInfoLocalizations': { attributes: ['locale', 'name', 'subtitle', 'privacyPolicyUrl'], relationships: ['appInfo'] },
  'PATCH appInfoLocalizations': { attributes: ['name', 'subtitle', 'privacyPolicyUrl'] },
  'PATCH appStoreVersions': { attributes: ['copyright'] },
  'POST appStoreVersionLocalizations': { attributes: ['locale', 'description', 'keywords', 'promotionalText', 'marketingUrl', 'supportUrl'], relationships: ['appStoreVersion'] },
  'PATCH appStoreVersionLocalizations': { attributes: ['description', 'keywords', 'promotionalText', 'marketingUrl', 'supportUrl'] },
  'POST appStoreReviewDetails': { attributes: ['notes', ...CONTACT], relationships: ['appStoreVersion'] },
  'PATCH appStoreReviewDetails': { attributes: ['notes', ...CONTACT] },
  'POST betaAppLocalizations': { attributes: ['locale', 'description'], relationships: ['app'] },
  'PATCH betaAppLocalizations': { attributes: ['description'] },
  'POST betaBuildLocalizations': { attributes: ['locale', 'whatsNew'], relationships: ['build'] },
  'PATCH betaBuildLocalizations': { attributes: ['whatsNew'] },
  'POST appAssetLibraryImages': { attributes: ['fileName', 'fileSize', 'category', 'referenceName'], relationships: ['assetLibrary'] },
  'PATCH appAssetLibraryImages': { attributes: ['uploaded'] },
  'POST appAssetLibraryPlacements': { attributes: ['placementType', 'placementGroup'], relationships: ['image', 'appStoreVersionLocalization'] },
  'POST appAssetLibraryPlacementOrderingRequests': { attributes: ['placementGroup'], relationships: ['orderedPlacements', 'appStoreVersionLocalization'] },
};

class Refused extends Error {}

/** Throws unless this exact change is allowed. Runs before every request that is not a read. */
function guard(method, path, body) {
  const [, type, id, ...more] = /^\/v1\/([A-Za-z]+)(?:\/([\w-]+))?(\/.*)?$/.exec(path) ?? [];
  const rule = type && ALLOWED[`${method} ${type}`];
  const data = body?.data;
  if (!rule || more.some(Boolean) || (method === 'POST') === Boolean(id) || data?.type !== type || data?.id !== id) throw new Refused(`This tool never does that: ${method} ${path}`);
  for (const part of ['attributes', 'relationships']) {
    const extra = Object.keys(data[part] ?? {}).filter((name) => !(rule[part] ?? []).includes(name));
    if (extra.length > 0) throw new Refused(`This tool never changes ${extra.join(', ')} of ${type}.`);
  }
  if (Object.keys(data).some((name) => !['type', 'id', 'attributes', 'relationships'].includes(name)) || Object.keys(body).length !== 1) throw new Refused(`There is more in this request than a change to ${type}.`);
}

/** The key, and the backups with the name, mail and phone of the review contact. They never go where git, a cloud folder or another computer would have them. */
function stayPrivate(folder = HOME) {
  // Where it really is. A link can stand in a safe place and lead to another.
  const real = existsSync(folder) ? realpathSync.native(folder) : resolve(folder);
  for (const path of [folder, real]) {
    if (/^(\\\\|\/\/)(?!\?)/.test(path)) throw new Error(`${folder} is on another computer. Move it to this one first.`);
    if (/onedrive|dropbox|google ?drive|icloud|nextcloud|owncloud|syncthing|[\\/](?:my drive|box|box sync)(?:[\\/]|$)/i.test(path)) throw new Error(`${folder} is in a folder that is copied to a cloud. Move it out first.`);
  }
  for (let at = real; ; at = dirname(at)) {
    if (existsSync(join(at, '.git'))) throw new Error(`${folder} is inside the git repository ${at}. Move it out first.`);
    if (dirname(at) === at) return folder;
  }
}

/** Reads where the key is. The key stays in its file: it signs, and nothing here prints it or keeps it. */
function account(folder = HOME) {
  let config;
  try {
    config = JSON.parse(readFileSync(join(folder, 'config.json'), 'utf8'));
  } catch {
    throw new Error(`There is no readable ${join(folder, 'config.json')}. docs/store-releases.md says what goes in it.`);
  }
  const { keyId, issuerId, keyFile } = config;
  if (!/^[A-Z0-9]{10}$/.test(keyId) || !/^[0-9a-f-]{36}$/.test(issuerId) || !keyFile) throw new Error('config.json needs keyId, issuerId and keyFile.');
  const keyPath = resolve(folder, keyFile);
  stayPrivate(dirname(keyPath));
  if (existsSync(keyPath)) stayPrivate(dirname(realpathSync.native(keyPath)));
  return { keyId, issuerId, keyPath };
}

function token({ keyId, issuerId, keyPath }, now = Math.floor(Date.now() / 1000)) {
  let key;
  try {
    key = createPrivateKey(readFileSync(keyPath));
  } catch {
    // The reason could quote the file, so it is left out.
    throw new Error(`The key at ${keyPath} is missing or is not a private key.`);
  }
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  // Apple takes at most 20 minutes.
  const text = `${part({ alg: 'ES256', kid: keyId, typ: 'JWT' })}.${part({ iss: issuerId, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`;
  return `${text}.${sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const MAYBE_LATER = [429, 500, 502, 503, 504];

function connect(who, { fetch = globalThis.fetch, pause = wait } = {}) {
  let signed;
  let until = 0;
  const bearer = () => {
    if (Date.now() > until) {
      signed = token(who);
      until = Date.now() + 10 * 60_000;
    }
    return signed;
  };

  async function send(method, path, body) {
    if (method !== 'GET') guard(method, path, body);
    const url = new URL(path, APPLE);
    if (url.origin !== APPLE) throw new Refused(`Not Apple's address: ${url.origin}`);
    for (let attempt = 1; ; attempt++) {
      let answer;
      try {
        answer = await fetch(url, {
          method,
          redirect: 'error',
          signal: AbortSignal.timeout(30_000),
          headers: { authorization: `Bearer ${bearer()}`, ...(body ? { 'content-type': 'application/json' } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
      } catch (e) {
        // After a lost connection nobody knows whether a new thing was made, so making one is never tried twice.
        if (method === 'POST' || attempt === 4) throw new Error(`Apple did not answer ${method} ${url.pathname}: ${e.cause?.code ?? e.name}. Run check before trying again.`);
        await pause(1000 * 2 ** attempt);
        continue;
      }
      const again = answer.status === 429 || (MAYBE_LATER.includes(answer.status) && method !== 'POST');
      if (again && attempt < 4) {
        await pause(Math.min(60, Number(answer.headers.get('retry-after')) || 2 ** attempt) * 1000);
        continue;
      }
      const text = await answer.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        // A page and not an answer. The status below says enough.
      }
      if (!answer.ok) {
        // Apple may quote what it refused, and here that can be a name or a phone number.
        const person = /ReviewDetail/i.test(url.pathname);
        const why = json?.errors?.map((x) => `${x.code}${person ? '' : `: ${x.detail}`}${x.source?.pointer ? ` (${x.source.pointer})` : ''}`).join('\n') || 'no reason given';
        const failed = new Error(`Apple answered ${answer.status} to ${method} ${url.pathname}\n${why}`);
        failed.status = answer.status;
        throw failed;
      }
      return json;
    }
  }

  return {
    get: (path) => send('GET', path),
    /** Every page of a list. */
    async all(path) {
      const data = [];
      const included = [];
      for (let next = path; next; ) {
        const page = await send('GET', next);
        data.push(...page.data);
        included.push(...(page.included ?? []));
        next = page.links?.next;
      }
      return { data, included };
    },
    /** The same, or nothing when Apple has none of it. */
    async maybe(path) {
      try {
        return (await send('GET', path)).data;
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    change: (method, path, body) => send(method, path, body),
    /** One part of a picture. Apple gives a signed address for it, so our token does not go along. */
    async part({ method, url, requestHeaders }, bytes) {
      const to = new URL(url);
      if (method !== 'PUT' || to.protocol !== 'https:' || !/(^|\.)apple\.com$/.test(to.hostname)) throw new Refused(`Apple named an address this tool does not trust: ${to.hostname}`);
      for (let attempt = 1; ; attempt++) {
        const answer = await fetch(to, { method, redirect: 'error', body: bytes, signal: AbortSignal.timeout(120_000), headers: Object.fromEntries(requestHeaders.map((h) => [h.name, h.value])) }).catch(() => null);
        if (answer?.ok) return;
        if (attempt === 4) throw new Error(`A part of the picture did not arrive (${answer?.status ?? 'no answer'}).`);
        await pause(1000 * 2 ** attempt);
      }
    },
  };
}

module.exports = { stayPrivate, HOME, CONTACT, ALLOWED, Refused, guard, account, token, connect };
