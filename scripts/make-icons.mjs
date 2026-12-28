// Draws the app icons from the wheel itself: the top half of the three rings,
// with the real segments and the same OKLCH colors as components/EmotionWheel.tsx.
//
//   node scripts/make-icons.mjs
//
// Icons that sit on someone else's background (favicon, web icons, the iOS
// home screen icon, the splash mark, the Android adaptive foreground) are
// transparent so they read on light and dark. The iOS app icon and the
// maskable web icon must be opaque, so they keep the paper ground.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { EMOTIONS } from '../src/data/emotions.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAPER = [0xfb, 0xfa, 0xf7];

// Ring radii as fractions of the outer radius.
const RINGS = {
  core: [0.36, 0.6],
  nuance: [0.637, 0.815],
  symptom: [0.85, 1],
};
const SEGMENT_GAP = 0.012; // gap between neighbors, as a fraction of the outer radius

// ---- Color, kept in step with colorAt() in components/EmotionWheel.tsx ----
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

// ---- Segments, same layout as buildSegments() ----
function segments() {
  const out = { core: [], nuance: [], symptom: [] };
  const coreSpan = 360 / EMOTIONS.length;
  EMOTIONS.forEach((em, i) => {
    const center = (90 - i * coreSpan + 360) % 360;
    const aStart = (center - coreSpan / 2 + 360) % 360;
    const aEnd = aStart + coreSpan;
    out.core.push([aStart, aEnd]);
    const nSpan = coreSpan / em.children.length;
    em.children.forEach((n, j) => {
      const nEnd = aEnd - j * nSpan;
      out.nuance.push([nEnd - nSpan, nEnd]);
      const sSpan = nSpan / n.symptoms.length;
      n.symptoms.forEach((_, k) => {
        const sEnd = nEnd - k * sSpan;
        out.symptom.push([sEnd - sSpan, sEnd]);
      });
    });
  });
  for (const ring of Object.keys(out)) {
    out[ring] = out[ring].map(([a, b]) => ({ a, b, rgb: colorAt((a + b) / 2, ring) }));
  }
  return out;
}
const SEGS = segments();

// Returns the color under a point given in outer-radius units (y up), or null.
function sample(x, y) {
  if (y < 0) return null; // only the top half
  const r = Math.hypot(x, y);
  let ring = null;
  for (const [name, [r0, r1]] of Object.entries(RINGS)) if (r >= r0 && r <= r1) ring = name;
  if (!ring) return null;
  const ang = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  for (const s of SEGS[ring]) {
    let d = ang - s.a;
    d = ((d % 360) + 360) % 360;
    const span = s.b - s.a;
    if (d > span) continue;
    // The flat bottom edge is a cut through the wheel, not a gap.
    const edgeIsCut = (e) => Math.abs(wrapHue(e)) < 1e-6 || Math.abs(wrapHue(e - 180)) < 1e-6;
    const toStart = edgeIsCut(s.a) ? Infinity : (d * Math.PI) / 180 * r;
    const toEnd = edgeIsCut(s.b) ? Infinity : ((span - d) * Math.PI) / 180 * r;
    if (Math.min(toStart, toEnd) < SEGMENT_GAP / 2) return null;
    return s.rgb;
  }
  return null;
}

/**
 * size: canvas px. width: dial width as a fraction of the canvas.
 * ground: null for transparent, or an RGB triple.
 */
function draw(file, { size, width, ground = null }) {
  const png = new PNG({ width: size, height: size, colorType: 6 });
  const R = (width * size) / 2;
  const cx = size / 2;
  const cy = size / 2 + R / 2; // center the half dial's box vertically
  const SS = 6;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let rr = 0, gg = 0, bb = 0, aa = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS - cx) / R;
          const y = (cy - (py + (sy + 0.5) / SS)) / R;
          const c = sample(x, y);
          if (c) { rr += c[0]; gg += c[1]; bb += c[2]; aa += 1; }
        }
      }
      const n = SS * SS;
      const i = (py * size + px) * 4;
      if (ground) {
        const t = aa / n;
        png.data[i] = Math.round(aa ? (rr / aa) * t + ground[0] * (1 - t) : ground[0]);
        png.data[i + 1] = Math.round(aa ? (gg / aa) * t + ground[1] * (1 - t) : ground[1]);
        png.data[i + 2] = Math.round(aa ? (bb / aa) * t + ground[2] * (1 - t) : ground[2]);
        png.data[i + 3] = 255;
      } else {
        // Straight (unpremultiplied) color, so edges carry no paper fringe.
        png.data[i] = aa ? Math.round(rr / aa) : 0;
        png.data[i + 1] = aa ? Math.round(gg / aa) : 0;
        png.data[i + 2] = aa ? Math.round(bb / aa) : 0;
        png.data[i + 3] = Math.round((aa / n) * 255);
      }
    }
  }
  writeFileSync(join(ROOT, file), PNG.sync.write(png, { colorType: ground ? 2 : 6 }));
  console.log(file);
}

// Transparent: the dial nearly fills the canvas.
draw('public/icons/icon-192.png', { size: 192, width: 0.94 });
draw('public/icons/icon-512.png', { size: 512, width: 0.94 });
draw('public/icons/apple-touch-icon.png', { size: 180, width: 0.94 });
draw('assets/favicon.png', { size: 48, width: 0.98 });
draw('assets/splash-icon.png', { size: 1024, width: 0.96 });
// Android crops the adaptive foreground to a circle 66% of the canvas wide.
draw('assets/adaptive-icon.png', { size: 1024, width: 0.59 });
// Opaque: the maskable icon keeps the dial inside the 80% safe circle;
// the iOS app icon must not have transparency.
draw('public/icons/icon-maskable-512.png', { size: 512, width: 0.71, ground: PAPER });
draw('assets/icon.png', { size: 1024, width: 0.86, ground: PAPER });
