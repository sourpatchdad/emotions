// The screenshots for the store page, through Apple's asset library. Only pictures Nathan approved are sent, and none is ever deleted.
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { DRAFT, rightVersion } = require('./listing.js');

/** The two sizes the page needs, and Apple's name for each place. */
const DEVICES = {
  iphone: { size: [1320, 2868], group: 'IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE' },
  ipad: { size: [2752, 2064], group: 'IPAD_13_PROFILE' },
};
const MOST = 10;
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The size of a PNG and whether it can be seen through, from its first bytes. */
function png(bytes) {
  if (bytes.length < 33 || bytes.toString('latin1', 1, 4) !== 'PNG' || bytes.toString('latin1', 12, 16) !== 'IHDR') throw new Error('not a PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), clear: [4, 6].includes(bytes[25]) || bytes.includes('tRNS', 33, 'latin1') };
}

/**
 * store/apple/screenshots.json lists what Nathan approved, with the fingerprint each file had then:
 *   { "native": true, "pictures": [{ "language", "device", "file", "sha256" }] }, in the order of the page.
 * A file that was changed after that is not the one that was approved, so nothing is sent.
 */
function approved(root, read = readFileSync) {
  const list = JSON.parse(read(join(root, 'store/apple/screenshots.json'), 'utf8'));
  if (list.pictures.length === 0) throw new Error('No screenshots are approved yet.');
  if (list.native !== true) throw new Error('Apple wants pictures of the app itself. These are not marked as taken from an iPhone or iPad build.');
  const places = {};
  return list.pictures.map(({ language, device, file, sha256 }) => {
    const { size, group } = DEVICES[device] ?? {};
    if (!size) throw new Error(`${file} is for ${device}, and there is no such device here.`);
    const bytes = read(join(root, file));
    if (sha(bytes) !== sha256) throw new Error(`${file} is not the picture that was approved.`);
    const { width, height, clear } = png(bytes);
    if (width !== size[0] || height !== size[1] || clear) throw new Error(`${file} is ${width} by ${height}${clear ? ' with clear parts' : ''}. Apple wants ${size.join(' by ')} without.`);
    const place = `${language}/${device}`;
    places[place] = (places[place] ?? 0) + 1;
    if (places[place] > MOST) throw new Error(`${place} has more than ${MOST} pictures.`);
    return { language, group, bytes, place, fileName: file.split('/').pop(), referenceName: `${place}/${sha256.slice(0, 16)}` };
  });
}

/** What is in the library and on the page now. */
async function readPictures(apple, now) {
  const library = await apple.maybe(`/v1/apps/${now.app.id}/assetLibrary`);
  if (!library) throw new Error('Apple shows no asset library for this app.');
  const images = (await apple.all(`/v1/appAssetLibraries/${library.id}/images`)).data;
  const placements = {};
  for (const page of now.pages) placements[page.attributes.locale] = (await apple.all(`/v1/appStoreVersionLocalizations/${page.id}/placements?filter[placementType]=APP_SCREENSHOT&include=image`)).data;
  return { library: library.id, images, placements };
}

const GONE = ['FAILED', 'ARCHIVED', 'REJECTED'];
const WAITING = ['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'];

/** Uploads what is missing and puts each language in order. Started again after it was cut off, it goes on and adds nothing twice. */
async function sendPictures(apple, listing, now, pictures, state, { upload = false, tell = () => {}, pause = (ms) => new Promise((done) => setTimeout(done, ms)) } = {}) {
  rightVersion(listing, now.version);
  const pageOf = (language) => now.pages.find((page) => page.attributes.locale === language) ?? null;
  const groups = Map.groupBy(pictures, (p) => p.place);
  const imageOf = (picture) => state.images.find((x) => x.attributes.referenceName === picture.referenceName && !GONE.includes(x.attributes.state));
  const there = (language, group) => (state.placements[language] ?? []).filter((x) => x.attributes.placementGroup === group);
  // Everything is looked at before anything is sent.
  for (const [place, list] of groups) {
    if (!pageOf(list[0].language)) throw new Error(`Apple has no page in ${list[0].language} yet. Save the texts first.`);
    const ours = new Set(list.map((p) => imageOf(p)?.id).filter(Boolean));
    const others = there(list[0].language, list[0].group).filter((x) => !ours.has(x.relationships?.image?.data?.id));
    if (others.length > 0) throw new Error(`${place} already has ${others.length} other pictures at Apple. This tool deletes nothing: take them out in App Store Connect first.`);
  }
  // Before every change: someone may have renamed the draft or sent it to review while the last picture went out.
  const ready = async () => {
    const version = (await apple.get(`/v1/appStoreVersions/${now.version.id}`)).data;
    rightVersion(listing, version);
    const state = version.attributes.appVersionState;
    if (!DRAFT.includes(state)) throw new Error(`The version at Apple is ${state} now, and no longer a draft. Nothing more was sent.`);
  };
  const change = async (...request) => {
    await ready();
    return apple.change(...request);
  };
  let count = 0;
  for (const [place, list] of groups) {
    const page = pageOf(list[0].language);
    const { group } = list[0];
    const order = [];
    for (const picture of list) {
      let image = imageOf(picture);
      const placed = image && there(picture.language, group).find((x) => x.relationships.image.data.id === image.id);
      tell(`${place} ${picture.fileName}: ${placed ? 'there already' : image ? 'in the library, not on the page' : 'new'}`);
      if (!upload) continue;
      if (!image) {
        const attributes = { fileName: picture.fileName, fileSize: picture.bytes.length, category: 'APP_SCREENSHOTS_AND_PREVIEWS', referenceName: picture.referenceName };
        image = (await change('POST', '/v1/appAssetLibraryImages', { data: { type: 'appAssetLibraryImages', attributes, relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: state.library } } } } })).data;
        state.images.push(image);
      }
      if (image.attributes.state === 'AWAITING_UPLOAD') {
        if (!image.attributes.uploadOperations?.length) image = (await apple.get(`/v1/appAssetLibraryImages/${image.id}`)).data;
        for (const part of image.attributes.uploadOperations) {
          await ready();
          await apple.part(part, picture.bytes.subarray(part.offset, part.offset + part.length));
        }
        image = (await change('PATCH', `/v1/appAssetLibraryImages/${image.id}`, { data: { type: 'appAssetLibraryImages', id: image.id, attributes: { uploaded: true } } })).data;
      }
      for (let tries = 0; WAITING.includes(image.attributes.state); tries++) {
        if (tries === 60) throw new Error(`Apple is still working on ${picture.fileName}. Run this again in a few minutes.`);
        await pause(5000);
        image = (await apple.get(`/v1/appAssetLibraryImages/${image.id}`)).data;
      }
      if (GONE.includes(image.attributes.state)) throw new Error(`Apple did not take ${picture.fileName}: ${image.attributes.stateDetails?.map((x) => x.description).join(' ') || image.attributes.state}`);
      if (placed) {
        order.push(placed.id);
        continue;
      }
      const { data } = await change('POST', '/v1/appAssetLibraryPlacements', {
        data: {
          type: 'appAssetLibraryPlacements',
          attributes: { placementType: 'APP_SCREENSHOT', placementGroup: group },
          relationships: { image: { data: { type: 'appAssetLibraryImages', id: image.id } }, appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: page.id } } },
        },
      });
      order.push(data.id);
      count += 1;
    }
    if (upload) {
      await change('POST', '/v1/appAssetLibraryPlacementOrderingRequests', {
        data: {
          type: 'appAssetLibraryPlacementOrderingRequests',
          attributes: { placementGroup: group },
          relationships: { orderedPlacements: { data: order.map((id) => ({ type: 'appAssetLibraryPlacements', id })) }, appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: page.id } } },
        },
      });
    }
  }
  return count;
}

/** The approved pictures that Apple does not show on their page, after it was read again. */
const notThere = (pictures, { images, placements }) =>
  pictures.filter((p) => !(placements[p.language] ?? []).some((x) => x.attributes.placementGroup === p.group && images.find((i) => i.id === x.relationships?.image?.data?.id)?.attributes.referenceName === p.referenceName)).map((p) => `${p.place} ${p.fileName}`);

module.exports = { notThere, DEVICES, png, approved, readPictures, sendPictures };
