// Draws the picture set: node docs/design/pictures/draw.mjs
// Only paths, circles, groups and clip paths, so each picture ports straight to react-native-svg.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

// The same hand every time: a seeded wobble, so running this again changes nothing.
let seed = 1;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const wob = (a) => (rnd() * 2 - 1) * a;
const n = (v) => +v.toFixed(1);

const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
const dot = (x, y, r, fill, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${more}/>`;
const line = (d, stroke, w = 3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const at = (x, y, s, body, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${body}</g>`;
const turn = (deg, x, y, body) => `<g transform="rotate(${deg} ${x} ${y})">${body}</g>`;
const op = (o) => ` fill-opacity="${o}"`;

/** A soft closed shape through its points. */
function blobD(p) {
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < p.length; i++) {
    const [a, b, c, e] = [-1, 0, 1, 2].map((k) => p[(i + k + p.length) % p.length]);
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d + 'Z';
}
const blob = (p, fill, more) => path(blobD(p), fill, more);

/** Straight edges as scissors cut them: rounded corners and a slight bow. */
function cutD(p, r = 3, bow = 0.9) {
  const L = p.length;
  const toward = (a, b, dist) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = Math.min(dist, len / 2.05) / len;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  let d = '';
  for (let i = 0; i < L; i++) {
    const from = toward(p[i], p[(i + L - 1) % L], r);
    const to = toward(p[i], p[(i + 1) % L], r);
    if (!i) d = `M${n(from[0])} ${n(from[1])}`;
    d += `Q${n(p[i][0])} ${n(p[i][1])} ${n(to[0])} ${n(to[1])}`;
    const next = toward(p[(i + 1) % L], p[i], r);
    if (i < L - 1) d += `Q${n((to[0] + next[0]) / 2 + wob(bow))} ${n((to[1] + next[1]) / 2 + wob(bow))} ${n(next[0])} ${n(next[1])}`;
  }
  return d + 'Z';
}
const cut = (p, fill, r, more) => path(cutD(p, r), fill, more);
const box = (x, y, w, h, fill, r = 3, more) => cut([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, r, more);
const oval = (x, y, rx, ry, fill, more) =>
  blob(Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [x + Math.cos(a) * rx * (1 + wob(0.015)), y + Math.sin(a) * ry * (1 + wob(0.015))];
  }), fill, more);

/** One dry stroke of a wide brush. */
function streak(x, y, w, h, fill, o = 0.6) {
  const top = [], low = [], k = 5;
  for (let i = 0; i <= k; i++) {
    const t = i / k, thick = Math.sin(Math.PI * (0.12 + t * 0.76)) * h * 0.5;
    top.push([x - w / 2 + w * t + wob(w * 0.03), y - thick + wob(h * 0.16)]);
    low.unshift([x - w / 2 + w * t + wob(w * 0.03), y + thick + wob(h * 0.16)]);
  }
  return blob([...top, ...low], fill, op(o));
}

const LIGHT = {
  dawn: { sky: '#fddfca', hills: ['#a6bfda', '#80b0ba', '#5f9a8a'], brush: ['#fbcdbd', '#d9dcdc', '#ffe6cf'], leaf: ['#40766a', '#5b9079'], trunk: '#6b5040', frame: ['#d8b89e', '#fdf6e8'], sill: ['#dabfa7', '#b48d74', '#f5d8a9'] },
  day: { sky: '#aed9ef', hills: ['#92c4d0', '#9cc8a2', '#7bad80'], brush: ['#c5e4f1', '#a2cdec', '#d3ecf3'], leaf: ['#4b825b', '#6ca26b'], trunk: '#705741', frame: ['#9fc0d6', '#fdf9ec'], sill: ['#e8dcc8', '#c9ae94', '#f3ead8'] },
  dusk: { sky: '#e6bfcb', hills: ['#a596bf', '#7c83ab', '#56718b'], brush: ['#f4c9bd', '#cfa9c6', '#f0cfd0'], leaf: ['#41607a', '#5b7d90'], trunk: '#54465a', frame: ['#b797b0', '#fbeee9'], sill: ['#cdaebb', '#97748c', '#f0c6b4'] },
  night: { sky: '#6b759f', hills: ['#566686', '#41576f', '#2b4a5e'], brush: ['#7a7eab', '#7a6c9b', '#626c98'], leaf: ['#1f3a4d', '#28505f'], trunk: '#222b3c', frame: ['#8c96bb', '#dadcec'], sill: ['#7a84a4', '#555f84', '#a8979f'] },
};
const INK = '#3a3340';
const CREAM = '#fdf3e0';

const HILL = [
  'M-4 158C44 150 80 176 130 170C178 164 206 146 246 150V270H-4Z',
  'M-4 199C70 208 150 188 246 190V270H-4Z',
  'M-4 229C70 218 164 228 246 213V270H-4Z',
];
const hills = (l, from = 0) => HILL.slice(from).map((d, i) => path(d, l.hills[i + from])).join('');
const skyStrokes = (l, spots) => spots.map(([x, y, w, h], i) => streak(x, y, w, h, l.brush[i % 3], 0.75)).join('');
const STROKES = [[150, 45, 110, 11], [190, 72, 90, 9], [60, 66, 90, 9], [200, 112, 80, 10], [40, 118, 70, 8], [120, 92, 90, 8]];
const sky = (l, spots = STROKES) => box(-6, -6, 252, 280, l.sky, 0) + skyStrokes(l, spots);
const sun = (x, y, r) => oval(x, y, r * 1.55, r * 1.55, '#f6ebc0') + oval(x, y, r, r, '#ffcb74');
const moon = (x, y, r) => oval(x, y, r * 1.6, r * 1.6, '#868db4') + oval(x, y, r, r, '#f1e6c4') + oval(x - r * 0.35, y - r * 0.15, r * 0.16, r * 0.15, '#dccfa9') + oval(x + r * 0.2, y + r * 0.42, r * 0.12, r * 0.11, '#dccfa9');
const stars = (p) => p.map(([x, y, r = 2]) => dot(x, y, r, '#f1e6c4')).join('');
const lowSun = (x, y, r, c) => c.map((f, i) => oval(x, y, r * [2.15, 1.55, 1][i], r * [2.15, 1.55, 1][i], f)).join('');
const DAWN_SUN = ['#ffdcae', '#ffd095', '#ffb85c'];
const cloud = (x, y, s = 1) => at(x, y, s, blob([[-34, 5], [-24, -3], [-12, -4], [-4, -12], [10, -10], [18, -3], [34, -2], [28, 5], [6, 7], [-16, 8]], '#fdfbf4'));
const steam = (x, y, s = 1) => at(x, y, s, line('M-6 0C-14 -9 1 -14 -7 -26', '#fffaf0', 3.4) + line('M7 0C15 -10 1 -14 9 -30', '#fffaf0', 3.4));

function tree(l, x, y, s = 1) {
  return at(x, y, s,
    path('M-11 -46C-5 -40 -5 -20 -7 0H7C5 -20 5 -38 13 -46Z', l.trunk) +
    blob([[-50, -62], [-49, -83], [-36, -98], [-22, -115], [0, -117], [20, -114], [36, -98], [50, -76], [46, -56], [28, -46], [10, -51], [-10, -43], [-34, -45]], l.leaf[0]) +
    blob([[-38, -70], [-31, -88], [-15, -101], [0, -103], [-3, -92], [-15, -84], [-23, -72]], l.leaf[1]) +
    blob([[8, -72], [16, -84], [26, -83], [22, -72], [12, -67]], l.leaf[1]));
}
const pine = (x, y, s, a, b) => at(x, y, s,
  box(-5, -14, 10, 16, '#6b5040', 2) + cut([[0, -58], [31, -10], [-31, -10]], a, 6) + cut([[0, -84], [25, -38], [-25, -38]], a, 6) + cut([[0, -104], [18, -66], [-18, -66]], a, 5) +
  blob([[-3, -92], [-11, -72], [-8, -68], [-1, -78]], b) + blob([[-7, -57], [-17, -42], [-12, -40], [-4, -49]], b) + blob([[-10, -30], [-22, -14], [-15, -13], [-5, -23]], b));
const flower = (x, y, c, s = 1) => at(x, y, s, line('M0 0C1 5 0 9 1 14', '#4b825b', 2) + [0, 1, 2, 3, 4].map((i) => dot(Math.cos(i * 1.257 - 1.57) * 4.2, Math.sin(i * 1.257 - 1.57) * 4.2, 3.4, c)).join('') + dot(0, 0, 2.6, '#ffcb74'));

function mug(x, y, s = 1, c = ['#83b3d2', '#6793b6', '#a9cde2']) {
  return at(x, y, s,
    line('M21 -38C40 -43 43 -14 19 -15', c[1], 7.5) +
    path(cutD([[-24, -48], [24, -48], [18, 0], [-17, 0]], 6), c[0]) + oval(0, -47, 24, 4.6, c[1]) + oval(0, -46, 19, 2.8, '#8a5a46') +
    blob([[-17, -36], [-14, -38], [-11, -16], [-13, -11], [-16, -18]], c[2]));
}
const shade = (x, y, w, c = '#6b4a3a', o = 0.2) => oval(x, y, w, 5.5, c, op(o));

// A round bird on a branch, feet at 0,0.
function bird(x, y, s, [body, wing, belly], flip, nap) {
  return at(x, y, s,
    line('M-5 -6V2M7 -6V2', '#8a5f45', 2.6) +
    cut([[-24, -26], [-52, -10], [-46, -3], [-18, -10]], wing, 4) +
    blob([[-29, -26], [-22, -46], [-9, -62], [10, -69], [27, -60], [32, -42], [28, -19], [12, -5], [-9, -5], [-24, -13]], body) +
    blob([[30, -38], [28, -19], [12, -5], [-3, -6], [2, -22], [14, -35]], belly) +
    blob([[-24, -34], [-10, -42], [4, -33], [3, -20], [-10, -13], [-27, -16]], wing) +
    cut([[29, -53], [43, -47], [30, -42]], '#f0a35e', 2) +
    (nap ? line('M13 -51C15 -48 19 -48 21 -51', INK, 2.4) : dot(18, -51, 3.1, INK) + dot(19, -52.2, 1, '#fff')) +
    oval(18, -41, 4.6, 3, '#f4a99a', op(0.75)), flip);
}
const BLUE = ['#7fa9cb', '#5d88ad', '#fbead3'], CORAL = ['#ee9c80', '#cf7a62', '#fdebd2'], GOLD = ['#f3c674', '#d9a24f', '#fff4dc'], SAGE = ['#8fb996', '#6b9a78', '#fbf0d6'];
const leafAt = (x, y, deg, c, s = 1) => `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})">${blob([[0, 0], [8, -7], [20, -7], [29, 0], [19, 6], [8, 6]], c)}</g>`;
const branch = (l) =>
  path('M-6 214C50 202 120 208 176 199C196 196 214 188 246 176V186C222 199 200 206 180 209C120 218 50 214 -6 228Z', l.trunk) +
  line('M196 199C206 188 208 178 218 170', l.trunk, 5) +
  leafAt(217, 171, -70, l.leaf[0]) + leafAt(214, 176, -140, l.leaf[1], 0.8) + leafAt(30, 212, 40, l.leaf[0]) + leafAt(44, 211, 100, l.leaf[1], 0.8) + leafAt(150, 208, 60, l.leaf[0], 0.9);

// A cat, sitting. Face on, or from behind, looking out.
function cat(x, y, s, [fur, dark, pale], back) {
  const ears = cut([[-25, -86], [-24, -116], [-5, -99]], fur, 4) + cut([[25, -86], [24, -116], [5, -99]], fur, 4);
  const body = blob([[-18, -72], [-31, -44], [-37, -18], [-32, -2], [0, 1], [32, -2], [37, -18], [31, -44], [18, -72]], fur);
  const head = blob([[-30, -80], [-25, -97], [-9, -104], [9, -104], [25, -97], [30, -80], [22, -64], [0, -58], [-22, -64]], fur);
  if (back) {
    return at(x, y, s, line('M26 -8C52 2 62 -12 54 -26C50 -34 42 -30 45 -23', dark, 10) + body + ears + head + line('M-21 -65C-8 -58 8 -58 21 -65', '#d5745f', 5.5) +
      line('M-7 -103C-7 -98 -6 -95 -6 -92M0 -104V-90M7 -103C7 -98 6 -95 6 -92', dark, 3.6) + line('M-12 -50C-5 -46 5 -46 12 -50M-15 -36C-6 -31 6 -31 15 -36M-16 -21C-6 -16 6 -16 16 -21', dark, 4));
  }
  return at(x, y, s, line('M26 -8C54 0 58 -22 48 -36', dark, 10) + body +
    blob([[-14, -58], [14, -58], [17, -32], [8, -14], [-8, -14], [-17, -32]], pale) + oval(-12, -2, 11, 6, pale) + oval(12, -2, 11, 6, pale) + ears +
    cut([[-21, -93], [-21, -108], [-11, -100]], '#f0ab98', 2) + cut([[21, -93], [21, -108], [11, -100]], '#f0ab98', 2) + head +
    oval(-7, -72, 9, 7, pale) + oval(7, -72, 9, 7, pale) + line('M-6 -102V-93M0 -103V-91M6 -102V-93', dark, 3) +
    dot(-13, -83, 3.4, INK) + dot(13, -83, 3.4, INK) + dot(-12, -84.2, 1.1, '#fff') + dot(14, -84.2, 1.1, '#fff') +
    cut([[-3.5, -77], [3.5, -77], [0, -73]], '#d9796b', 1.2) + line('M0 -73C-1 -69 -5 -69 -6 -71M0 -73C1 -69 5 -69 6 -71', INK, 1.7) +
    oval(-20, -75, 4.5, 3, '#f0ab98', op(0.8)) + oval(20, -75, 4.5, 3, '#f0ab98', op(0.8)));
}
const GINGER = ['#eda869', '#cf8549', '#fdf0dc'], GREY = ['#8d93ab', '#6d7390', '#e8e6ee'];

// ---- Two formats, both from the reference -------------------------------------------------
const ARCH = 'M9 247C3 243 4 232 5 220C7 180 5 150 6 124C8 54 56 7 118 6C184 5 233 54 235 122C236 160 234 196 237 226C237 240 233 248 224 249C190 254 150 253 120 252C80 252 46 248 26 248C19 248 13 249 9 247Z';
const arch = (id, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 258"><defs><clipPath id="${id}"><path d="${ARCH}"/></clipPath></defs><g clip-path="url(#${id})">${body}</g></svg>\n`;

const PANE = 'M80 226C78 190 79 150 80 118C83 62 116 29 159 28C204 28 238 62 240 116C241 154 240 190 240 226C240 229 238 230 236 230H84C81 230 80 229 80 226Z';
function sillPic(id, l, view, things, extra = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 288"><defs><clipPath id="${id}"><path d="${PANE}"/></clipPath></defs>` +
    path('M61 240C63 200 59 150 62 114C66 48 108 9 160 8C214 8 255 50 258 112C261 150 258 200 260 240Z', l.frame[0]) +
    path('M71 240C73 200 69 150 72 116C76 58 112 19 160 18C208 18 245 58 248 114C250 152 248 200 250 240Z', l.frame[1]) +
    `<g clip-path="url(#${id})"><g transform="translate(40 4)">${view}</g></g>` +
    path('M157 24C159 90 156 160 158 234H164C163 160 164 90 163 24Z', l.frame[1]) + path('M76 131C130 128 190 133 244 130V136C190 139 130 134 76 137Z', l.frame[1]) + extra +
    path('M20 238C110 234 220 239 298 236C304 236 306 239 306 246L304 268C304 272 301 274 297 274C200 277 110 273 22 275C17 275 15 272 15 268L16 244C16 240 17 238 20 238Z', l.sill[0]) +
    streak(225, 250, 130, 8, l.sill[2], 0.45) + streak(90, 262, 120, 7, l.sill[2], 0.4) +
    path('M12 272C100 269 220 274 308 271C309 273 308 274 306 275C210 279 100 276 14 276C11 275 11 273 12 272Z', l.sill[1]) + things + '</svg>\n';
}
const viewOf = (l, light) => sky(l, STROKES) + light + hills(l);
const { dawn, day, dusk, night } = LIGHT;
const STARS = [[60, 40, 2.4], [178, 34, 2], [206, 84, 2.6], [150, 100, 1.8], [30, 126, 2.2], [190, 128, 1.7]];

// ---- The pictures -------------------------------------------------------------------------
const PICTURES = {
  time: {
    morning: () => arch('morning', sky(dawn) + lowSun(80, 172, 46, DAWN_SUN) + hills(dawn) + tree(dawn, 172, 224)),
    day: () => arch('day', sky(day) + sun(84, 76, 35) + cloud(38, 146, 0.9) + cloud(196, 128, 0.9) + hills(day) + tree(day, 172, 226)),
    evening: () => arch('evening', sky(dusk) + lowSun(84, 186, 38, ['#f6cdb8', '#f7b795', '#ef8f6c']) + hills(dusk) + line('M96 74C101 67 106 68 109 74C112 68 118 67 122 73M128 92C132 87 136 88 138 92C140 88 144 87 148 91', '#7d6687', 3) + tree(dusk, 172, 224)),
    night: () => arch('night', sky(night) + stars(STARS) + moon(84, 78, 32) + hills(night) + tree(night, 172, 224)),
  },
  place: {
    home: () => arch('home', sky(dawn, STROKES.slice(0, 5)) + oval(190, 74, 38, 38, '#ffdcae') + oval(190, 74, 24, 24, '#ffc36f') + hills(dawn) +
      [[86, 48, 10], [96, 32, 13], [115, 20, 15]].map(([x, y, r]) => oval(x, y, r, r * 0.82, '#fdf6ec', op(0.92))).join('') +
      box(74, 62, 20, 44, '#b9674f', 3) + box(56, 122, 122, 104, CREAM, 4) + streak(96, 142, 60, 7, '#f3dfc2', 0.9) + streak(150, 214, 46, 6, '#f3dfc2', 0.9) +
      cut([[117, 58], [196, 130], [184, 138], [50, 138], [38, 130]], '#d5826a', 7) + streak(112, 104, 62, 7, '#e39a80', 0.9) + streak(124, 122, 92, 6, '#c06f59', 0.7) +
      path('M78 228V176C78 156 114 156 114 176V228Z', '#6d9cbc') + dot(107, 198, 3, '#ffe0a0') + box(128, 156, 36, 34, '#ffcf7c', 3) + line('M146 156V190M128 173H164', '#fffaf0', 4) + box(124, 188, 44, 7, '#d5826a', 2) +
      path('M76 226H116C124 238 140 244 150 262H50C62 246 74 240 76 226Z', '#f3dfc0') +
      blob([[160, 230], [162, 210], [178, 202], [194, 206], [208, 218], [208, 234]], dawn.leaf[0]) + blob([[170, 219], [180, 209], [190, 212], [180, 220]], dawn.leaf[1]) + blob([[30, 232], [34, 216], [48, 212], [62, 222], [64, 234]], dawn.leaf[0]) + flower(34, 236, '#fff6e6') + flower(190, 234, '#f7b39d') + flower(212, 238, '#fff6e6')),
    work: () => arch('work', box(-6, -6, 252, 280, '#c4dcdf', 0) + skyStrokes({ brush: ['#d4e6e6', '#b5d1d6', '#d4e6e6'] }, STROKES) +
      oval(62, 142, 70, 70, '#f3ebc6') + path('M-4 204C80 200 160 206 246 202V270H-4Z', '#cda283') + streak(80, 222, 130, 7, '#deb797', 0.9) + streak(176, 240, 110, 7, '#b98c6e', 0.6) +
      shade(140, 213, 82) + shade(50, 214, 34) +
      line('M50 206L32 142L62 86', '#c9705a', 7) + dot(32, 142, 6, '#a95a48') + box(26, 202, 48, 11, '#c9705a', 5) + turn(-24, 66, 88, cut([[50, 72], [80, 72], [96, 104], [34, 104]], '#e38b70', 6) + oval(65, 104, 14, 6, '#ffdf96')) +
      box(90, 108, 118, 88, '#4f6478', 9) + `<g transform="translate(98 116)">` + box(0, 0, 102, 71, '#fddfca', 4) + oval(36, 46, 23, 23, '#ffd095') + oval(36, 46, 14, 14, '#ffb85c') + path('M0 50C26 44 52 56 102 44V68C102 70 101 71 98 71H4C1 71 0 70 0 68Z', '#80b0ba') + path('M0 60C36 54 66 64 102 56V68C102 70 101 71 98 71H4C1 71 0 70 0 68Z', '#5f9a8a') + '</g>' +
      cut([[84, 196], [214, 196], [224, 209], [74, 209]], '#71879b', 5) + mug(184, 236, 0.72) + cut([[84, 226], [136, 222], [140, 246], [82, 249]], '#fdf6e8', 3) + line('M92 233L126 230M93 240L114 238', '#b7a893', 2.4)),
    school: () => arch('school', sky(day) + sun(182, 74, 26) + cloud(64, 66, 0.9) + hills(day, 0) + path('M-4 212C80 208 160 214 246 210V270H-4Z', '#dcb693') + streak(90, 236, 130, 7, '#e9caa9', 0.9) + shade(120, 218, 88) +
      box(46, 186, 146, 32, '#5f8db0', 6) + box(56, 192, 132, 20, '#fdf6e8', 3) + box(46, 186, 24, 32, '#5f8db0', 6) +
      box(58, 156, 126, 31, '#e0866b', 6) + box(62, 162, 112, 19, '#fdf6e8', 3) + box(160, 156, 26, 31, '#e0866b', 6) +
      box(50, 130, 122, 27, '#6fa07c', 6) + box(62, 135, 108, 17, '#fdf6e8', 3) + box(50, 130, 22, 27, '#6fa07c', 6) + line('M84 143H158M84 171H150M84 201H176', '#e5d6bd', 2) +
      line('M112 88C112 80 114 76 118 71', '#6b5040', 4) + leafAt(115, 80, -22, '#6ca26b', 0.9) + blob([[82, 106], [86, 92], [99, 87], [112, 91], [125, 87], [138, 93], [141, 108], [134, 124], [122, 131], [111, 129], [100, 131], [88, 122]], '#d96f5e') + blob([[91, 106], [94, 97], [102, 94], [98, 103], [95, 113]], '#eb9684')),
    outdoors: () => arch('outdoors', sky(day) + sun(150, 70, 28) + cloud(66, 92, 1) + cut([[4, 176], [66, 104], [110, 158], [152, 116], [226, 184]], '#83aebf', 10) + cut([[66, 104], [84, 126], [70, 132], [60, 126], [48, 125]], '#f4f7f2', 3) + hills(day) +
      path('M112 176C150 186 96 198 118 210C146 224 78 234 72 264H158C152 240 182 228 152 208C132 196 164 188 122 176Z', '#f1dfbb') + pine(48, 224, 1, '#4b825b', '#6ca26b') + pine(200, 226, 1.12, '#437656', '#6ca26b') + pine(166, 200, 0.6, '#5b9068', '#7fb27c') + pine(84, 196, 0.5, '#5b9068', '#7fb27c') + flower(30, 236, '#fff6e6') + flower(174, 238, '#f7b39d') + flower(54, 240, '#ffd98f')),
    car: () => arch('car', sky(dawn) + lowSun(176, 150, 32, DAWN_SUN) + hills(dawn, 0) + tree(dawn, 36, 206, 0.62) + path('M-4 206C80 200 170 208 246 202V270H-4Z', '#8d93a3') + path('M-4 202C80 196 170 204 246 198V206C170 212 80 204 -4 210Z', '#f3dfc0') + line('M14 240L50 239M92 239L134 240M176 239L216 238', '#fdf3e0', 5) +
      shade(122, 223, 90, '#3a3340', 0.25) + box(80, 104, 74, 16, '#b88560', 6) + line('M98 102V120M134 102V120', '#8a5f45', 5) + line('M72 120H166', '#6b5040', 4) +
      blob([[62, 172], [72, 144], [86, 125], [120, 120], [154, 124], [170, 144], [180, 170]], '#e58a70') + cut([[78, 164], [89, 135], [114, 131], [114, 164]], '#d8edf2', 6) + cut([[123, 164], [123, 131], [149, 135], [165, 164]], '#d8edf2', 6) + blob([[90, 150], [98, 139], [104, 138], [92, 158]], '#f6fbfa') +
      blob([[30, 196], [32, 174], [48, 163], [90, 160], [160, 160], [198, 164], [212, 178], [212, 200], [198, 210], [120, 212], [44, 210]], '#e58a70') + streak(120, 172, 140, 6, '#f1a78e', 0.9) + path('M32 196C90 202 160 200 213 194L210 204C180 212 60 213 38 208Z', '#cc705a') + line('M118 166V198', '#cc705a', 2.5) + line('M127 178H138', '#fdf3e0', 4) + oval(206, 180, 6, 8, '#ffe39e') + oval(34, 182, 4, 7, '#c4584a') +
      [70, 174].map((x) => oval(x, 208, 21, 21, '#4a4654') + oval(x, 208, 10, 10, '#e8dfd2')).join('')),
    cafe: () => arch('cafe', sky(day, STROKES.slice(0, 3)) + cloud(196, 42, 0.8) + box(26, 62, 190, 180, '#f8e6cb', 4) + streak(86, 74, 80, 6, '#efd5b2', 0.9) + path('M-4 228C80 224 170 230 246 226V270H-4Z', '#b9b0a8') + streak(90, 243, 120, 6, '#cdc5bb', 0.9) +
      box(40, 132, 92, 72, '#5e8f8a', 4) + box(47, 126, 78, 71, '#ffe3a8', 3) + mug(80, 190, 0.74, ['#e58a70', '#cc705a', '#f1a78e']) + steam(80, 148, 0.7) + box(104, 178, 16, 14, '#d9a066', 6) + box(38, 200, 96, 9, '#4d7a76', 3) +
      box(148, 126, 54, 104, '#5e8f8a', 4) + box(156, 134, 38, 52, '#ffe3a8', 3) + dot(156, 196, 3.4, '#ffe0a0') +
      Array.from({ length: 6 }, (_, i) => { const x = 18 + i * 34; return path(`M${x + 6 - i * 2} 90H${x + 38 - i * 2}L${x + 34} 128C${x + 34} 146 ${x} 146 ${x} 128Z`, i % 2 ? '#fdf6e8' : '#de7f68'); }).join('') + box(20, 82, 200, 12, '#c56a55', 4) +
      box(26, 212, 24, 22, '#c9785c', 4) + blob([[20, 214], [20, 196], [32, 184], [48, 188], [57, 202], [54, 215]], '#4b825b') + blob([[28, 203], [34, 193], [42, 194], [34, 204]], '#6ca26b')),
    bed: () => arch('bed', box(-6, -6, 252, 280, '#7d86b0', 0) + skyStrokes({ brush: ['#8a92ba', '#727aa6', '#8a88b4'] }, STROKES) +
      path('M76 98C74 44 90 24 120 24C152 24 166 46 164 98Z', '#dadcec') + path('M84 92C82 50 94 32 120 32C146 32 158 52 156 92Z', '#4d5884') + oval(126, 60, 17, 17, '#6f79a8') + oval(126, 60, 11, 11, '#f1e6c4') + stars([[98, 58, 1.8], [104, 78, 1.6], [147, 80, 1.6]]) + line('M120 32V92', '#dadcec', 3.6) +
      path('M-4 224C80 220 160 226 246 222V270H-4Z', '#566189') + path('M36 214V146C36 116 70 108 120 108C170 108 204 116 204 146V214Z', '#a8765c') + path('M48 210V150C48 128 76 120 120 120C164 120 192 128 192 150V210Z', '#bd8a6d') +
      blob([[54, 172], [54, 150], [70, 142], [98, 143], [112, 151], [112, 172], [84, 178]], '#fdf3e0') + blob([[128, 172], [128, 151], [142, 143], [170, 142], [186, 150], [186, 172], [156, 178]], '#fdf3e0') + streak(82, 166, 36, 5, '#e3d8d2', 0.9) + streak(160, 166, 36, 5, '#e3d8d2', 0.9) +
      blob([[28, 236], [30, 192], [44, 174], [84, 170], [120, 174], [156, 170], [196, 174], [210, 192], [212, 236], [120, 242]], '#6f9fc0') + path('M31 196C32 182 40 174 60 172C100 168 140 176 180 171C200 172 208 184 209 196C160 188 80 202 31 196Z', '#fbe9cf') +
      [[62, 212], [100, 216], [140, 214], [178, 211], [81, 230], [120, 232], [160, 230]].map(([x, y]) => dot(x, y, 4.6, '#fbd9a0')).join('')),
    water: () => arch('water', sky(dawn) + sun(80, 82, 28) + cloud(188, 62, 0.8) + path('M-4 146C80 143 160 148 246 144V270H-4Z', '#83b8cc') + path('M150 146C178 128 214 130 246 124V148Z', '#7da79a') + [[60, 160, 80, 6], [186, 166, 90, 6], [70, 186, 100, 7], [200, 196, 70, 6], [130, 210, 90, 6]].map(([x, y, w, h]) => streak(x, y, w, h, '#b6dbe2', 0.85)).join('') +
      line('M136 88V178', '#6b5040', 5) + cut([[142, 90], [190, 164], [142, 168]], '#fdf6e8', 6) + cut([[130, 104], [130, 166], [92, 162]], '#ee9c80', 6) + path('M84 174C120 178 160 178 198 172C194 192 184 200 172 201H112C98 200 88 190 84 174Z', '#a8664e') + path('M84 174C120 178 160 178 198 172L196 180C160 186 120 186 87 182Z', '#c9846a') + streak(140, 204, 116, 6, '#d5ecec', 0.95) +
      path('M-4 226C40 210 90 232 140 226C190 220 216 230 246 222V270H-4Z', '#f3dcb4') + path('M-4 222C40 206 90 228 140 222C190 216 216 226 246 218V226C216 234 190 226 140 231C90 236 40 214 -4 232Z', '#fbf6ea') + at(64, 240, 1, blob([[-10, 4], [-8, -5], [0, -9], [8, -5], [10, 4], [0, 7]], '#ee9c80') + line('M0 4V-6M-4 4L-5 -4M4 4L5 -4', '#fbd9c4', 1.6))),
  },
  company: {
    'on-your-own': () => arch('on-your-own', sky(dawn) + lowSun(114, 146, 44, DAWN_SUN) + branch(dawn) + bird(108, 207, 1.42, BLUE, false, true)),
    'with-someone': () => arch('with-someone', sky(day) + sun(66, 68, 24) + cloud(190, 72, 0.9) + branch(day) + bird(164, 203, 1.18, CORAL) + bird(78, 210, 1.18, BLUE)),
    family: () => arch('family', sky(dusk) + lowSun(120, 126, 40, ['#f1cdc2', '#f6c5a8', '#f3a884']) + branch(dusk) + bird(46, 213, 0.98, SAGE) + bird(196, 198, 0.94, CORAL, true) + bird(102, 210, 0.52, GOLD) + bird(143, 206, 0.46, BLUE, true, true)),
    pet: () => arch('pet', sky(day, STROKES.slice(1)) + sun(182, 72, 26) + hills(day) + shade(120, 234, 62, '#2f5a3a', 0.25) + cat(118, 233, 1.42, GINGER) + flower(34, 226, '#fff6e6', 1.2) + flower(212, 222, '#f7b39d', 1.2)),
  },
  moment: {
    'journal-empty': () => sillPic('journal-empty', dawn, viewOf(dawn, lowSun(146, 172, 36, DAWN_SUN)),
      shade(104, 266, 34) + mug(98, 264, 1.02) + steam(98, 208, 0.9) + shade(208, 267, 74) +
      cut([[136, 264], [150, 226], [208, 228], [208, 266]], '#c56f5a', 4) + cut([[280, 264], [266, 226], [208, 228], [208, 266]], '#b86350', 4) +
      path('M142 259L155 223C172 217 194 218 208 226V263C192 255 162 254 142 259Z', '#fffaf0') + path('M274 259L261 223C244 217 222 218 208 226V263C224 255 254 254 274 259Z', '#f7ecd9') + line('M208 227V262', '#d9c6ac', 2.4) +
      turn(-20, 240, 236, box(212, 234, 48, 7, '#f0b45f', 1) + cut([[212, 234], [212, 241], [201, 237.5]], '#f7dfc0', 0.6) + dot(203, 237.5, 1.7, INK) + box(256, 234, 8, 7, '#ee9c80', 2))),
    'patterns-empty': () => sillPic('patterns-empty', day, viewOf(day, sun(170, 78, 24) + cloud(76, 90, 0.9)),
      shade(244, 266, 30) + line('M242 226C240 206 246 196 242 178', '#4b825b', 4) + leafAt(242, 212, -28, '#6ca26b', 1.15) + leafAt(242, 206, -150, '#4b825b', 1.2) + leafAt(243, 190, -40, '#4b825b', 1.1) + leafAt(243, 186, -140, '#6ca26b', 1.05) + leafAt(242, 180, -88, '#6ca26b', 0.9) + cut([[220, 230], [266, 230], [259, 266], [227, 266]], '#d5826a', 5) + box(216, 222, 54, 13, '#e39a80', 4) +
      shade(118, 267, 82) + blob([[36, 262], [40, 246], [56, 238], [76, 242], [84, 256], [80, 266], [54, 268]], '#9aa7ad') + blob([[46, 252], [52, 245], [62, 244], [54, 251]], '#bcc7ca') + streak(62, 259, 30, 4, '#c9d1d1', 0.9) +
      blob([[92, 263], [96, 244], [112, 233], [130, 238], [138, 254], [134, 266], [110, 268]], '#cfc2b2') + blob([[103, 249], [109, 241], [118, 240], [110, 248]], '#e6dccf') + line('M97 258C110 254 122 262 135 256', '#eee6da', 3) +
      blob([[148, 263], [152, 250], [166, 244], [184, 248], [190, 260], [184, 267], [162, 268]], '#7f8f97') + blob([[158, 255], [164, 250], [172, 250], [165, 255]], '#a3b0b5') + dot(174, 259, 2, '#c6cfd1') + dot(180, 256, 1.6, '#c6cfd1') + dot(167, 262, 1.6, '#c6cfd1')),
    'no-match': () => sillPic('no-match', day, viewOf(day, sun(74, 80, 24) + cloud(170, 86, 1)),
      shade(120, 267, 66) + path('M54 262C76 268 120 266 156 264C172 262 178 244 172 232C166 228 158 232 157 240C155 250 140 252 120 252C94 252 74 256 54 262Z', '#e6b283') + line('M168 234L176 216M163 233L161 214', '#e6b283', 3.6) + dot(176, 215, 3.6, INK) + dot(161, 213, 3.6, INK) + line('M165 247C167 249 170 249 171 246', INK, 2) + oval(162, 244, 3.6, 2.4, '#f0a08c', op(0.8)) +
      oval(108, 228, 36, 34, '#d98a6b') + line('M108 230C110 222 98 220 95 231C93 246 118 250 125 232C130 210 100 202 86 216', '#f6d9b8', 6) +
      shade(238, 267, 44) + turn(40, 224, 224, box(218, 244, 13, 40, '#a8664e', 5) + `<circle cx="224.5" cy="216" r="28" fill="#e4f4f6" fill-opacity="0.75" stroke="#c9846a" stroke-width="8"/>` + blob([[206, 212], [212, 200], [224, 196], [214, 206], [210, 216]], '#ffffff', op(0.85)))),
    'not-sure-yet': () => sillPic('not-sure-yet', dawn, sky(dawn) + oval(84, 92, 30, 30, '#ffe9cb') + hills(dawn) + [[80, 150, 190, 22], [170, 172, 180, 22], [60, 194, 170, 20], [170, 214, 200, 22], [140, 128, 130, 14]].map(([x, y, w, h]) => streak(x, y, w, h, '#fbf0e6', 0.72)).join(''),
      shade(204, 266, 58) + cat(198, 264, 1.12, GREY, true) + shade(110, 267, 30) + mug(106, 265, 0.92) + steam(106, 214, 0.8)),
    reminder: () => sillPic('reminder', dusk, viewOf(dusk, lowSun(66, 174, 30, ['#f6cdb8', '#f7b795', '#ef8f6c'])),
      shade(188, 267, 46) + line('M168 254L160 266M208 254L216 266', '#6b5040', 7) + line('M176 176C178 164 198 164 200 176', '#8a5f45', 5) + turn(-32, 162, 190, oval(162, 188, 17, 12, '#e8b35f')) + turn(32, 214, 190, oval(214, 188, 17, 12, '#e8b35f')) +
      oval(188, 222, 41, 41, '#6f9fc0') + oval(188, 222, 32, 32, '#fdf6e8') + [[188, 196], [188, 248], [162, 222], [214, 222]].map(([x, y]) => dot(x, y, 2.4, '#8d7f78')).join('') + line('M188 222V203M188 222L202 230', INK, 4.4) + dot(188, 222, 4, '#d5826a') + blob([[155, 208], [160, 196], [170, 188], [163, 200], [158, 212]], '#a9cde2') +
      shade(92, 267, 38) + leafAt(92, 220, -30, '#5b8a72', 0.95) + line('M91 226C91 222 92 219 93 215', '#5b7a58', 4) + blob([[60, 246], [64, 230], [80, 222], [98, 222], [116, 230], [121, 246], [112, 262], [90, 267], [68, 261]], '#f4a869') + blob([[70, 242], [73, 233], [82, 229], [78, 238]], '#fbcb9b') + [[92, 244], [102, 236], [86, 255], [105, 251]].map(([x, y]) => dot(x, y, 1.4, '#d98549')).join('')),
    'saved-copy': () => sillPic('saved-copy', day, viewOf(day, sun(72, 76, 24) + cloud(166, 92, 1)),
      shade(180, 267, 72) + cut([[118, 214], [242, 214], [238, 266], [122, 266]], '#c98d68', 5) + streak(170, 246, 90, 6, '#dba683', 0.9) + cut([[110, 194], [250, 194], [248, 218], [112, 218]], '#dba27c', 6) + streak(176, 202, 110, 5, '#ebbd9b', 0.9) + box(170, 208, 20, 22, '#e8b35f', 4) + dot(180, 218, 3, '#8a5f45') + line('M180 219V223', '#8a5f45', 2.4) + box(196, 234, 32, 20, '#fdf6e8', 3) + line('M202 241H222M202 247H214', '#b7a893', 2) +
      line('M124 250H132M228 260H233', '#a8704f', 3) +
      shade(74, 267, 28) + line('M70 224C66 204 72 196 70 186M78 224C84 208 84 200 90 192', '#4b825b', 3.4) + flower(70, 182, '#fff6e6', 2) + flower(92, 190, '#f7b39d', 1.8) + leafAt(69, 210, -150, '#6ca26b', 0.8) + blob([[52, 246], [58, 230], [64, 222], [84, 222], [90, 230], [96, 246], [88, 265], [60, 265]], '#d8edf2') + blob([[60, 244], [64, 233], [68, 232], [65, 248]], '#ffffff')),
    share: () => sillPic('share', dawn, viewOf(dawn, lowSun(66, 170, 32, DAWN_SUN)),
      shade(150, 267, 76) + turn(-4, 150, 230, box(88, 196, 122, 72, '#fdf6e8', 5) + cut([[90, 266], [138, 226], [160, 226], [208, 266]], '#f3e4cc', 4) + cut([[89, 197], [209, 197], [156, 240], [142, 240]], '#f9ecd6', 6) + line('M92 199L143 239C147 242 151 242 155 239L206 199', '#dcc5a4', 3) + oval(149, 238, 13, 12.5, '#d5745f') + blob([[149, 246], [141, 238], [142, 232], [149, 235], [156, 232], [157, 238]], '#ee9c80')) +
      shade(252, 267, 28) + bird(248, 266, 0.92, BLUE, true)),
    private: () => sillPic('private', night, viewOf(night, stars(STARS) + moon(120, 72, 25)),
      oval(214, 262, 72, 11, '#f0c79a', op(0.45)) + shade(214, 268, 36, '#2b3050', 0.3) + oval(214, 263, 32, 7, '#8db7d6') + oval(214, 261, 23, 4, '#6f9fc0') + box(200, 212, 28, 50, '#f5ecd8', 5) + blob([[204, 220], [208, 218], [208, 248], [205, 250]], '#fffaf0') + line('M214 212V204', INK, 3) + blob([[214, 206], [205, 194], [208, 180], [215, 164], [222, 181], [224, 194]], '#f6ad5a') + blob([[214, 204], [210, 195], [215, 182], [219, 195]], '#ffe39e') +
      line('M128 262H166M156 262V270M165 262V269', '#e8b35f', 5) + `<circle cx="117" cy="262" r="8.5" fill="none" stroke="#e8b35f" stroke-width="5"/>`,
      path('M46 14C80 10 120 10 150 14C140 70 118 124 84 152C82 180 84 214 86 240H46C50 160 44 90 46 14Z', '#b98aa0') + path('M274 14C240 10 200 10 170 14C180 70 202 124 236 152C238 180 236 214 234 240H274C270 160 276 90 274 14Z', '#b98aa0') +
      line('M66 22C70 70 68 110 62 142M92 22C94 60 88 100 76 136M118 22C116 50 106 84 92 114M254 22C250 70 252 110 258 142M228 22C226 60 232 100 244 136M202 22C204 50 214 84 228 114M62 166C64 190 62 214 64 236M258 166C256 190 258 214 256 236', '#a0738c', 4) + box(44, 148, 46, 11, '#f0c79a', 5) + box(230, 148, 46, 11, '#f0c79a', 5) + box(34, 8, 252, 9, '#6d5a72', 4)),
  },
};

export const written = {};
for (const [group, set] of Object.entries(PICTURES)) {
  mkdirSync(join(HERE, group), { recursive: true });
  for (const [name, draw] of Object.entries(set)) {
    seed = [...name].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 2147483646 + 1;
    const svg = draw();
    writeFileSync(join(HERE, group, `${name}.svg`), svg);
    (written[group] ??= {})[name] = svg;
  }
}
