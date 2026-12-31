// Draws the app icons in the shape and OKLCH colors of the wheel.
//
//   node scripts/make-icons.mjs
//
// The app icon is the inner two rings of the wheel, set off center so the dial
// runs out of the bottom right of the square. It sits on the paper ground, so the
// crop reads the same on any home screen. The systems that round or mask an icon
// themselves (iOS, Android, maskable web icons) get full-bleed art; the plain web
// icons and the favicon get their own rounded corners, transparent outside.
//
// Phones that color their icons get the same drawing in the same place: on nothing for dark, so
// the system's own dark tile shows through, and in grays or one color where the phone brings the tint.
//
// The splash mark is the half dial from the check-in screen, on transparency.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The icon shows the wheel the app was published with, and stays as it is when the words change.
// One list for each family, with the number of body signals beside each of its feelings.
const DIAL = [
  [3, 3, 2, 2],
  [3, 2, 3, 2],
  [2, 3, 2],
  [3, 2, 3, 2],
  [2, 2, 3, 2],
  [2, 2, 3, 2],
];
const PAPER = [0xfb, 0xfa, 0xf7];
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

// Ring radii and the gap between neighbors, as fractions of the outer radius.
const HALF_DIAL = {
  rings: { core: [0.36, 0.6], nuance: [0.637, 0.815], symptom: [0.85, 1] },
  gap: 0.012,
};
// Two rings and wider gaps stay clear down to 16 px.
const APP_ICON = {
  rings: { core: [0.3, 0.62], nuance: [0.65, 1] },
  gap: 0.02,
  // Where the hub sits in the visible square, from the top left, and the dial's radius.
  hub: 0.88,
  radius: 0.84,
  // The wheel turned a quarter counterclockwise, so amber, coral and pink face out.
  turn: 90,
};
// The home screen icons of the web version leave a little more paper around the dial.
const WEB_DIAL = { hub: 0.89, radius: 0.77 };
// The home screen of a phone shows a little more of the wheel, so green stands in the corner. Nathan picked it from the
// maskable web icon, which looks the same.
const PHONE = { visible: 0.87, dial: WEB_DIAL };

// ---- Color ----
const CORE_HUES = [75, 25, -10, -65, -125, -205, -285];
const wrapHue = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
function hueAt(angle) {
  const u = (((90 - angle) % 360) + 360) % 360;
  const i = Math.floor(u / 60);
  const t = (u - i * 60) / 60;
  const h = CORE_HUES[i] + (CORE_HUES[i + 1] - CORE_HUES[i]) * t;
  return ((h % 360) + 360) % 360;
}
function oklchToRgb(L, C, hueDeg) {
  const h = (hueDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return lin.map((v) => {
    v = Math.min(1, Math.max(0, v));
    return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
  });
}
function colorAt(angle, ring) {
  const h = hueAt(angle);
  let { l, c } = ring === 'core' ? { l: 0.72, c: 0.13 } : ring === 'nuance' ? { l: 0.65, c: 0.16 } : { l: 0.58, c: 0.18 };
  const yellow = Math.exp(-((wrapHue(h - 95) / 32) ** 2));
  l += 0.13 * yellow;
  c *= 1 - 0.12 * yellow;
  return oklchToRgb(l, c, h);
}

/** How light a color looks, spread so the inner ring is close to white and no wedge sinks into the black. */
function grayOf([r, g, b]) {
  const lin = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const light = Math.cbrt(0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]);
  const gray = Math.round(255 * Math.min(1, Math.max(0.5, 0.58 + (light - 0.62) * 2)));
  return [gray, gray, gray];
}

// ---- Segments ----
function segments() {
  const out = { core: [], nuance: [], symptom: [] };
  const coreSpan = 360 / DIAL.length;
  DIAL.forEach((family, i) => {
    const center = (90 - i * coreSpan + 360) % 360;
    const aStart = (center - coreSpan / 2 + 360) % 360;
    const aEnd = aStart + coreSpan;
    out.core.push([aStart, aEnd]);
    const nSpan = coreSpan / family.length;
    family.forEach((signals, j) => {
      const nEnd = aEnd - j * nSpan;
      out.nuance.push([nEnd - nSpan, nEnd]);
      const sSpan = nSpan / signals;
      for (let k = 0; k < signals; k++) {
        const sEnd = nEnd - k * sSpan;
        out.symptom.push([sEnd - sSpan, sEnd]);
      }
    });
  });
  for (const ring of Object.keys(out)) {
    out[ring] = out[ring].map(([a, b]) => ({ a, b, rgb: colorAt((a + b) / 2, ring) }));
  }
  return out;
}
const SEGS = segments();

const wrap360 = (d) => ((d % 360) + 360) % 360;

// The color of a dial under a point given in outer-radius units (y up), or null.
function dialColor({ rings, gap, turn = 0 }, x, y) {
  const r = Math.hypot(x, y);
  const ring = Object.keys(rings).find((name) => r >= rings[name][0] && r <= rings[name][1]);
  if (!ring) return null;
  const angle = wrap360((Math.atan2(y, x) * 180) / Math.PI - turn);
  for (const s of SEGS[ring]) {
    const d = wrap360(angle - s.a);
    const span = s.b - s.a;
    if (d > span) continue;
    // The half dial's flat bottom edge is a cut through the wheel, not a gap.
    const isCut = (e) => !turn && Math.abs(Math.sin((e * Math.PI) / 180)) < 1e-6;
    const toStart = isCut(s.a) ? Infinity : ((d * Math.PI) / 180) * r;
    const toEnd = isCut(s.b) ? Infinity : (((span - d) * Math.PI) / 180) * r;
    return Math.min(toStart, toEnd) < gap / 2 ? null : s.rgb;
  }
  return null;
}

/** Writes a square PNG. `at(u, v)` gives the color at a point of the unit square (y down), or null. */
function write(file, size, at, opaque = false) {
  const png = new PNG({ width: size, height: size, colorType: 6 });
  const SS = 6;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, hits = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = at((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size);
          if (c) { r += c[0]; g += c[1]; b += c[2]; hits += 1; }
        }
      }
      // Straight (unpremultiplied) color, so transparent edges carry no fringe.
      const i = (py * size + px) * 4;
      png.data[i] = hits ? Math.round(r / hits) : 0;
      png.data[i + 1] = hits ? Math.round(g / hits) : 0;
      png.data[i + 2] = hits ? Math.round(b / hits) : 0;
      png.data[i + 3] = Math.round((hits / (SS * SS)) * 255);
    }
  }
  writeFileSync(join(ROOT, file), PNG.sync.write(png, { colorType: opaque ? 2 : 6 }));
  console.log(file);
}

/**
 * The off-center app icon. `visible` is the middle share of the canvas a launcher shows;
 * the art is composed for that square and runs on past it. `corner` rounds the tile, as a
 * share of its width. `ground: null` leaves the paper out. `dial` places the hub and sizes the wheel.
 * `ink` turns the wheel's own colors into others.
 */
function appIcon(file, size, { visible = 1, corner = 0, ground = PAPER, dial = APP_ICON, ink = (rgb) => rgb } = {}) {
  const inset = (1 - visible) / 2;
  const { hub, radius } = dial;
  write(file, size, (u, v) => {
    const dx = Math.max(corner - u, u - (1 - corner), 0);
    const dy = Math.max(corner - v, v - (1 - corner), 0);
    if (corner && Math.hypot(dx, dy) > corner) return null;
    const x = ((u - inset) / visible - hub) / radius;
    const y = (hub - (v - inset) / visible) / radius;
    const rgb = dialColor(APP_ICON, x, y);
    return rgb ? ink(rgb) : ground;
  }, ground !== null && corner === 0);
}

/** The top half of the wheel, centered on transparency. `width` is its share of the canvas. */
function halfDial(file, size, width) {
  const R = width / 2;
  write(file, size, (u, v) => {
    const y = (0.5 + R / 2 - v) / R;
    return y < 0 ? null : dialColor(HALF_DIAL, (u - 0.5) / R, y);
  });
}

// iOS rounds these itself and needs them opaque.
appIcon('assets/icon.png', 1024, PHONE);
appIcon('assets/ios/icon-light.png', 1024, PHONE);
// The one that may be clear: Apple asks for it, so its own dark tile lies behind the wheel.
appIcon('assets/ios/icon-dark.png', 1024, { ...PHONE, ground: null });
// Expo lays a clear one over white, and iOS reads white as full tint. So the ground is black.
appIcon('assets/ios/icon-tinted.png', 1024, { ...PHONE, ground: BLACK, ink: grayOf });
appIcon('public/icons/apple-touch-icon.png', 180, { dial: WEB_DIAL });
// Android shows the middle 72 of the foreground's 108 units and lays it over
// the paper color set in app.json.
const ANDROID = { ...PHONE, visible: (PHONE.visible * 72) / 108 };
appIcon('assets/adaptive-icon.png', 1024, { ...ANDROID, ground: null });
// For themed icons Android keeps only the shape and brings both colors.
appIcon('assets/monochrome-icon.png', 1024, { ...ANDROID, ground: null, ink: () => WHITE });
// Maskable icons can lose up to a tenth on every side.
appIcon('public/icons/icon-maskable-512.png', 512, PHONE);
appIcon('public/icons/icon-192.png', 192, { corner: 0.22, dial: WEB_DIAL });
appIcon('public/icons/icon-512.png', 512, { corner: 0.22, dial: WEB_DIAL });
appIcon('assets/favicon.png', 48, { corner: 0.2 });
halfDial('assets/splash-icon.png', 1024, 0.96);
