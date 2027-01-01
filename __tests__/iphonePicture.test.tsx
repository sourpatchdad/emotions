import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { PixelRatio, Share, View } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';

type Kept = { path: string; written?: [string, unknown] };
const mockDisk = new Map<string, Kept>();
const mockWrite = jest.fn();
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) => parts.map((x) => (typeof x === 'string' ? x : (x as { path: string }).path)).join('/');
  class Directory {
    path: string;
    constructor(...parts: unknown[]) { this.path = join(parts); }
    get exists() { return mockDisk.has(this.path); }
    create() { mockDisk.set(this.path, { path: this.path }); }
    delete() { for (const path of [...mockDisk.keys()]) if (path === this.path || path.startsWith(`${this.path}/`)) mockDisk.delete(path); }
  }
  class File extends Directory {
    get uri() { return `file:///${this.path}`; }
    async write(content: string, options: unknown) { mockWrite(); mockDisk.set(this.path, { path: this.path, written: [content, options] }); }
  }
  return { Directory, File, Paths: { cache: 'cache' } };
});

import app from '../app.json';
import pack from '../package.json';
import type { CheckIn } from '../src/domain/checkIn';
import i18n from '../src/i18n';
import { FIELDS, TO_START, contentsOf, type Contents } from '../src/features/sharing/contents';
import { Easel } from '../src/features/sharing/Easel';
import { atEasel, type Order } from '../src/features/sharing/easelOrders';
import { measure } from '../src/features/sharing/faces';
import { layoutCard } from '../src/features/sharing/card';
import { PICTURE, layoutReport, wordsOn } from '../src/features/sharing/report';
import { FORMATS, PictureTooLongError, makeReportFile } from '../src/features/sharing/reportFile';
import { SharePicture } from '../src/features/sharing/SharePicture';
import { Place } from '../src/features/journal/EntryPainting';
import { BodyOn } from '../src/ui/art/Body';
import { dark, fonts, light, ui } from '../src/theme';
import { checkIn, feels, senses } from './helpers/shared';

const ONE = checkIn('one', new Date(2026, 9, 21, 19, 10), { entries: [feels('joy.grateful'), senses('body.warm-chest')], what: 'Called Mom on the walk back.', who: 'Mom', where: 'Home' });
const all = Object.fromEntries(FIELDS.map((f) => [f, true])) as typeof TO_START;
const contentsFor = (list: readonly CheckIn[], fields = TO_START): Contents => ({ ...contentsOf(list, { fields, summary: false, lang: 'en', locale: 'en-US', t: i18n.t }), opening: null });
const make = (contents: Contents, signal?: AbortSignal) => makeReportFile('picture', contents, { t: i18n.t, signal });

let orders: Order[];
let leave: () => void;
const draws = (png: string | undefined) => {
  leave = atEasel((order) => {
    if (!order) return;
    orders.push(order);
    order.done(png);
  });
};
let share: jest.SpyInstance;
beforeEach(() => {
  orders = [];
  mockDisk.clear();
  mockWrite.mockClear();
  share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);
  jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
  draws('cGlj\nture');
});
afterEach(() => {
  leave();
  jest.restoreAllMocks();
});

it('offers a picture first and text beside it', () => expect(FORMATS).toEqual(['picture', 'text']));

it('keeps the picture on the device, shares that very file, and leaves nothing behind', async () => {
  const file = await make(contentsFor([ONE]));
  const kept = [...mockDisk.values()].filter((x) => x.written);
  expect(kept).toHaveLength(1);
  expect(kept[0].path).toMatch(/^cache\/pictures\/[^/]+\/[^/]+\.png$/);
  expect(kept[0].written).toEqual(['cGljture', { encoding: 'base64' }]);
  expect(file.pages).toEqual([{ uri: `file:///${kept[0].path}`, words: wordsOn(orders[0].report.pages[0]) }]);
  await expect(file.send()).resolves.toBe('shared');
  expect(share.mock.calls).toEqual([[{ url: file.pages[0].uri }, { excludedActivityTypes: ['com.apple.UIKit.activity.SaveToCameraRoll'] }]]);
  share.mockResolvedValue({ action: Share.dismissedAction });
  await expect(file.send()).resolves.toBe('cancelled');
  file.release();
  expect([...mockDisk.keys()].filter((path) => path !== 'cache/pictures')).toEqual([]);
  expect(file.release).not.toThrow();
});

it('asks for no permission to Photos, because it never offers to save there', () => {
  // app.json has a note about Photos that Apple asks for because of a library. It is not this permission, and nothing asks for it.
  expect(app.expo.ios.infoPlist).not.toHaveProperty('NSPhotoLibraryAddUsageDescription');
  expect(Object.keys(pack.dependencies).filter((name) => /media-library|image-picker|camera/.test(name))).toEqual([]);
});

it('takes away only its own picture', async () => {
  const [first, second] = [await make(contentsFor([ONE])), await make(contentsFor([ONE]))];
  expect(first.pages[0].uri).not.toBe(second.pages[0].uri);
  first.release();
  expect([...mockDisk.values()].filter((x) => x.written).map((x) => `file:///${x.path}`)).toEqual([second.pages[0].uri]);
});

it('is as sharp as the one a browser makes', async () => {
  await make(contentsFor([ONE]));
  const [{ width, height, report }] = orders;
  expect([width, height].every(Number.isInteger)).toBe(true);
  expect(Math.abs(width * 3 - report.width * 2.5)).toBeLessThan(3);
  expect(Math.abs(height * 3 - report.height * 2.5)).toBeLessThan(3);
});

it('refuses what would be too small to read', async () => {
  const many = Array.from({ length: 600 }, (_, i) => ({ ...ONE, id: `n${i}` }));
  await expect(make(contentsFor(many, all))).rejects.toBeInstanceOf(PictureTooLongError);
  expect(orders).toEqual([]);
});

it('says so when there is no picture, and writes none', async () => {
  leave();
  await expect(make(contentsFor([ONE]))).rejects.toThrow('could not be drawn');
  draws(undefined);
  await expect(make(contentsFor([ONE]))).rejects.toThrow('could not be drawn');
  leave();
  jest.useFakeTimers();
  leave = atEasel(() => undefined);
  const never = expect(make(contentsFor([ONE]))).rejects.toThrow('could not be drawn');
  await jest.advanceTimersByTimeAsync(8000);
  await never;
  jest.useRealTimers();
  expect(mockWrite).not.toHaveBeenCalled();
});

it('stops at once when something was changed meanwhile', async () => {
  leave();
  const stop = new AbortController();
  leave = atEasel((order) => order && stop.abort());
  await expect(make(contentsFor([ONE]), stop.signal)).rejects.toThrow();
  expect(mockWrite).not.toHaveBeenCalled();
});

describe('the drawing', () => {
  const draw = async (contents: Contents, palette = light) => {
    const report = contents.card ? layoutCard(contents, contents.card, measure) : layoutReport(contents, i18n.t, PICTURE, measure);
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => void (tree = TestRenderer.create(<SharePicture report={report} card={contents.card} palette={palette} width={367} height={367} />)));
    return { report, tree };
  };

  it('says every word of the layout in its place, face and light color, and nothing else', async () => {
    for (const contents of [contentsFor([ONE], all), contentsFor([ONE, { ...ONE, id: 'two' }], all)]) {
      const { report, tree } = await draw(contents);
      const family = { display: fonts.display, regular: ui.regular.fontFamily, medium: ui.medium.fontFamily, strong: ui.strong.fontFamily };
      expect(tree.root.findAllByType(SvgText).map(({ props: { x, y, fontFamily, fontSize, fill, children } }) => ({ x, y, fontFamily, fontSize, fill, children }))).toEqual(
        report.pages[0].flatMap((m) => (m.kind === 'text' ? [{ x: m.x, y: m.y, fontFamily: family[m.font], fontSize: m.size, fill: m.soft ? light.inkSoft : light.ink, children: m.text }] : [])),
      );
      act(() => tree.unmount());
    }
  });

  it('has the body with a line to each word, in the colors it was asked for', async () => {
    const contents = contentsOf([ONE], { fields: TO_START, summary: false, body: true, look: 'dark', lang: 'en', locale: 'en-US', t: i18n.t });
    const { report, tree } = await draw(contents, dark);
    expect(tree.root.findByType(BodyOn).props).toEqual({ paint: contents.card!.body!.paint, palette: dark });
    expect(tree.root.findByType(Place).props.palette).toBe(dark);
    expect(new Set(tree.root.findAllByType(SvgText).map((x) => x.props.fill))).toEqual(new Set([dark.ink, dark.inkSoft]));
    const [tie, ...more] = report.pages[0].flatMap((m) => (m.kind === 'tie' ? [m] : []));
    const word = report.pages[0].find((m) => m.kind === 'text' && m.text === 'Warm chest')!;
    expect(more).toEqual([]);
    expect(tie.end).toBeLessThan(word.x);
    expect(Math.abs(tie.bend.y - word.y)).toBeLessThan(10);
    act(() => tree.unmount());
  });

  it('has the painting of the check-in, in light colors', async () => {
    const contents = contentsFor([ONE]);
    const { tree } = await draw(contents);
    expect(tree.root.findByType(Place).props).toEqual({ checkIn: contents.card!.painting, palette: light });
    act(() => tree.unmount());
  });

  it('leaves out what was switched off', async () => {
    const { tree } = await draw(contentsFor([ONE], { ...all, notes: false, people: false, places: false }));
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/Called|Mom|Home/);
    act(() => tree.unmount());
  });
});

it('is drawn out of sight, on the page, and gone once it is taken', async () => {
  leave();
  const taken = jest.fn((done: (png: string) => void) => done('cGlj'));
  jest.spyOn(global, 'requestAnimationFrame').mockImplementation((then) => (then(0), 0));
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => void (tree = TestRenderer.create(<Easel />)));
  expect(tree.toJSON()).toBeNull();
  let making!: ReturnType<typeof make>;
  await act(async () => void (making = make(contentsFor([ONE]))));
  const away = tree.root.findAllByType(View)[0];
  expect(away.props).toMatchObject({ 'aria-hidden': true, pointerEvents: 'none', style: { opacity: 0, width: 0, height: 0 } });
  const drawing = tree.root.findByType(SharePicture).props;
  tree.root.findByType(Svg).instance.toDataURL = taken;
  await act(async () => tree.root.find((x) => x.type === View && !!x.props.onLayout).props.onLayout());
  expect(taken).toHaveBeenCalledWith(expect.any(Function), { width: drawing.width, height: drawing.height });
  await act(async () => void (await making));
  expect(tree.toJSON()).toBeNull();
  act(() => tree.unmount());
});

it('knows how wide its letters are', () => {
  expect(measure('', 'regular', 15)).toBe(0);
  expect(measure('Gratitud, cálido', 'regular', 30)).toBeCloseTo(measure('Gratitud, cálido', 'regular', 15) * 2);
  // An accent typed as a sign of its own is the same letter.
  expect(measure('ca\u0301lido', 'regular', 15)).toBe(measure('cálido', 'regular', 15));
  // One emoji of several signs takes room for its pictures, never less than it needs.
  expect(measure('\u{1F44D}\u{1F3FD}', 'regular', 10)).toBe(13);
});
