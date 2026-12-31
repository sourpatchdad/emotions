import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dark, light } from '../src/theme';
import app from '../app.json';

type Picture = { width: number; height: number; data: Buffer };
// It comes with Expo and has no types of its own.
const { PNG } = jest.requireActual<{ PNG: { sync: { read(file: Buffer): Picture } } }>('pngjs');

const ROOT = join(__dirname, '..');
const read = (path: string) => PNG.sync.read(readFileSync(join(ROOT, path)));
/** Every pixel as red, green, blue and alpha. */
function pixels({ data }: Picture): number[][] {
  const out: number[][] = [];
  // One in seventeen is plenty for pictures this flat.
  for (let i = 0; i < data.length; i += 4 * 17) out.push([data[i], data[i + 1], data[i + 2], data[i + 3]]);
  return out;
}
const { ios, android, icon } = app.expo;
const splash = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen')![1] as {
  image: string;
  imageWidth: number;
  backgroundColor: string;
  dark: { backgroundColor: string };
  android: { imageWidth: number };
};

describe('the iPhone icons', () => {
  it.each(Object.entries(ios.icon))('%s is 1024 pixels square', (_, path) => {
    const { width, height } = read(path);
    expect([width, height]).toEqual([1024, 1024]);
  });

  it('light has the wheel far enough in for green in the corner', () => {
    const { width, height, data } = read(ios.icon.light);
    let green = 0;
    for (let y = Math.floor(height * 0.9); y < height; y++) for (let x = Math.floor(width * 0.5); x < width; x++) {
      const [r, g, b] = data.subarray((y * width + x) * 4);
      if (g > r + 40 && g > b + 20) green++;
    }
    // The icon before this one had none there.
    expect(green / (width * height)).toBeGreaterThan(0.002);
  });

  it('light is the icon Expo falls back to, with nothing clear in it', () => {
    expect(readFileSync(join(ROOT, ios.icon.light)).equals(readFileSync(join(ROOT, icon)))).toBe(true);
    expect(pixels(read(ios.icon.light)).every(([, , , a]) => a === 255)).toBe(true);
  });

  it('dark is the same wheel in the same colors, clear where the paper was', () => {
    const on = pixels(read(ios.icon.light));
    const off = pixels(read(ios.icon.dark));
    expect(off.some(([, , , a]) => a === 0)).toBe(true);
    off.forEach(([r, g, b, a], i) => {
      if (a === 255) expect([r, g, b]).toEqual(on[i].slice(0, 3));
    });
  });

  it('tinted is gray on black with nothing clear, because Expo lays clear over white', () => {
    const all = pixels(read(ios.icon.tinted));
    expect(all.every(([r, g, b, a]) => r === g && g === b && a === 255)).toBe(true);
    expect(all[0]).toEqual([0, 0, 0, 255]);
  });
});

describe('the Android icons', () => {
  it('have one shape in color and for a theme', () => {
    const color = pixels(read(android.adaptiveIcon.foregroundImage));
    const one = pixels(read(android.adaptiveIcon.monochromeImage));
    expect(one.map(([, , , a]) => a)).toEqual(color.map(([, , , a]) => a));
    expect(one.every(([r, g, b, a]) => a === 0 || (r === 255 && g === 255 && b === 255))).toBe(true);
  });
});

describe('the opening screen', () => {
  it('is the paper the app opens on, light and dark', () => {
    expect([splash.backgroundColor, splash.dark.backgroundColor]).toEqual([light.bg, dark.bg]);
    expect(android.adaptiveIcon.backgroundColor).toBe(light.bg);
  });

  it('fits the circle Android 12 and later show, 192 across', () => {
    const { width, height, data } = read(splash.image);
    let far = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 0) far = Math.max(far, Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2));
    expect((far / width) * splash.android.imageWidth).toBeLessThan(96);
    // The size it had before lost its corners.
    expect((far / width) * splash.imageWidth).toBeGreaterThan(96);
  });
});

it('every icon the web app names is there', () => {
  const { icons } = JSON.parse(readFileSync(join(ROOT, 'public/manifest.webmanifest'), 'utf8')) as { icons: { src: string; sizes: string }[] };
  for (const { src, sizes } of icons) {
    const { width, height } = read(join('public', src));
    expect(`${width}x${height}`).toBe(sizes);
  }
  expect(existsSync(join(ROOT, app.expo.web.favicon))).toBe(true);
});
