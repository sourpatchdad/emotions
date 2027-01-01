// Makes the website of the app: a first page, the privacy policy and the support page, in English and in Spanish.
//
//   node scripts/store/site.mjs            a draft to look at, with what is missing marked
//   node scripts/store/site.mjs --final    the real one. It stops while anything in store/site/site.json is missing
//
// The policy and the support page come from docs/privacy-policy.md and docs/support-page.md, so there is one text of each. It writes
// test-results/store/site and puts nothing online: Nathan decides where it goes. The pages load nothing from anyone else and set nothing.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit } from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../..');
const OUT = join(ROOT, 'test-results/store/site');
const final = argv.includes('--final');
const about = JSON.parse(readFileSync(join(ROOT, 'store/site/site.json'), 'utf8'));
const name = readFileSync(join(ROOT, 'store/apple/en-US/name.txt'), 'utf8').trim();
const missing = [...['address', 'publisher', 'email', 'date'].filter((x) => !about[x]), ...['address', 'email'].filter((x) => about[x] && about.checked?.[x] !== true).map((x) => `a check of the ${x}`)];
if (final && missing.length > 0) {
  console.error(`store/site/site.json still needs: ${missing.join(', ')}.`);
  exit(1);
}
const source = final ? 'native' : existsSync(join(ROOT, 'test-results/store/native-pictures')) ? 'native' : 'browser';
const pictures = join(ROOT, `test-results/store/${source}-pictures`);
if (!existsSync(pictures)) {
  console.error(`There are no pictures yet. Run: node scripts/store/shots/compose.mjs ${source}`);
  exit(1);
}

const safe = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (text) => text.replaceAll('Somatic Canvas', name).replace(/PUBLISHER/g, about.publisher ?? '[PUBLISHER]').replace(/CONTACT EMAIL/g, about.email ?? '[CONTACT EMAIL]').replace(/\bDATE\b/g, about.date ?? '[DATE]');
const inline = (text) =>
  safe(fill(text))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[the privacy policy\]\([^)]*\)/g, 'the privacy policy')
    .replace(about.email ? safe(about.email) : /$^/, (x) => `<a href="mailto:${x}">${x}</a>`);

/** One language of a page in docs/, from "## English" or "## Spanish" to the next. Headings, paragraphs and lists are all they have. */
function article(file, language) {
  const part = readFileSync(join(ROOT, 'docs', file), 'utf8').replace(/\r\n/g, '\n').split(`\n## ${language}\n`)[1];
  if (!part) throw new Error(`docs/${file} has no ${language}.`);
  return part
    .split('\n## ')[0]
    .trim()
    .split(/\n\n+/)
    .map((block) => {
      if (block.startsWith('### ')) return `<h1>${inline(block.slice(4))}</h1>`;
      if (block.startsWith('- ')) return `<ul>${block.slice(2).split('\n- ').map((x) => `<li>${inline(x.replace(/\n/g, ' '))}</li>`).join('')}</ul>`;
      return `<p>${inline(block.replace(/\n/g, ' '))}</p>`;
    })
    .join('\n');
}

const TEXT = {
  en: {
    store: 'en-US', language: 'English', other: 'Español', line: 'The art of feeling',
    lead: 'A private, illustrated journal for what you feel and where you feel it. Turn the wheel, find a word that fits, and keep it on your device.',
    test: 'Try the beta on iPhone or iPad', testNote: 'It opens in TestFlight, Apple\'s app for trying apps early.', apple: 'Get it on the App Store', google: 'Get it on Google Play',
    parts: [
      ['1-art-of-feeling', 'Start with a word, or without one', 'The wheel has 68 feelings and 32 body sensations. Hold a word to read what it means. If none fits, describe it in your own words or start with your body.'],
      ['6-a-space-for-your-thoughts', 'Every check-in has a painting', 'Each one keeps the colors of what you felt and the light of the hour. Add a note, who was there and where, or nothing at all.'],
      ['5-patterns-in-color', 'Look back at a month', 'Patterns shows the days, the feelings and where in your body you felt them. It counts. It never scores.'],
      ['8-your-feelings-stay-yours', 'It stays yours', 'There is no account, no ads and no analytics. Your check-ins are on your device, and something leaves only when you share it, save a copy or back up your device.'],
    ],
    care: 'Somatic Canvas is for noticing and naming what you feel. It does not diagnose or treat anything and does not replace professional care. In an emergency, contact your local emergency number. In the United States or Canada, call or text 988.',
    privacy: 'Privacy', support: 'Support and questions', home: 'Somatic Canvas',
  },
  es: {
    store: 'es-MX', language: 'Spanish', other: 'English', line: 'El arte de sentir',
    lead: 'Un diario privado e ilustrado para lo que sientes y el lugar del cuerpo donde lo sientes. Gira la rueda, encuentra una palabra que encaje y guárdala en tu dispositivo.',
    test: 'Prueba la beta en iPhone o iPad', testNote: 'Se abre en TestFlight, la aplicación de Apple para probar otras antes de que salgan.', apple: 'Descárgala en el App Store', google: 'Descárgala en Google Play',
    parts: [
      ['1-art-of-feeling', 'Empieza con una palabra, o sin ninguna', 'La rueda tiene 68 sentimientos y 32 sensaciones del cuerpo. Mantén el dedo en una palabra para leer qué significa. Si ninguna encaja, descríbelo con tus palabras o empieza por el cuerpo.'],
      ['6-a-space-for-your-thoughts', 'Cada registro tiene su pintura', 'Guarda los colores de lo que sentiste y la luz de esa hora. Agrega una nota, quién estaba y dónde, o nada.'],
      ['5-patterns-in-color', 'Mira un mes completo', 'Patrones muestra los días, los sentimientos y en qué parte del cuerpo los sentiste. Cuenta. Nunca califica.'],
      ['8-your-feelings-stay-yours', 'Es tuyo', 'No hay cuenta, ni anuncios, ni análisis de uso. Tus registros están en tu dispositivo, y algo sale solo cuando lo compartes, guardas una copia o respaldas tu dispositivo.'],
    ],
    care: 'Somatic Canvas sirve para notar y nombrar lo que sientes. No diagnostica ni trata nada, y no sustituye la atención profesional. En una emergencia, llama al número de emergencias de tu zona. En Estados Unidos, llama al 988 y marca 2.',
    privacy: 'Privacidad', support: 'Ayuda y preguntas', home: 'Somatic Canvas',
  },
};
const PAGES = { home: '', privacy: 'privacy/', support: 'support/' };

const CSS = `@font-face{font-family:Jost;src:url(/fonts/Jost_400Regular.ttf);font-display:swap}@font-face{font-family:Karla;src:url(/fonts/Karla_400Regular.ttf);font-display:swap}@font-face{font-family:Karla;font-weight:700;src:url(/fonts/Karla_700Bold.ttf);font-display:swap}
:root{--paper:#fbfaf7;--ink:#1c1a18;--soft:#5b5754;--hair:#dcd7ce;color-scheme:light dark}@media(prefers-color-scheme:dark){:root{--paper:#17140f;--ink:#f1ece4;--soft:#b8b0a5;--hair:#3b362e}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--paper);color:var(--ink);font:1.125rem/1.65 Karla,sans-serif}a{color:inherit;text-underline-offset:.2em}a:focus-visible{outline:2px solid;outline-offset:4px;border-radius:4px}
header,footer,main{max-width:70rem;margin:0 auto;padding:1.25rem 1.5rem}header,footer{display:flex;flex-wrap:wrap;gap:.25rem 1.5rem;align-items:center}header a,footer a{display:inline-flex;align-items:center;min-height:44px}header .name{display:flex;align-items:center;gap:.6rem;font:1.35rem Jost;text-decoration:none;margin-right:auto}header img{width:36px;height:36px;border-radius:9px}
h1,h2{font-family:Jost;font-weight:400;line-height:1.15;text-wrap:balance;letter-spacing:-.01em}h1{font-size:clamp(2.6rem,7vw,4.75rem);margin:0 0 1rem}h2{font-size:clamp(1.7rem,3.6vw,2.5rem);margin:0 0 .75rem}p{margin:0 0 1rem;text-wrap:pretty}
.top{display:grid;grid-template-columns:1.1fr .9fr;gap:3rem;align-items:center;padding:2rem 0 4rem}.top p{font-size:1.3rem;max-width:32ch}.lede{max-width:46rem;padding:1rem 0}.part{display:grid;grid-template-columns:1fr 1fr;gap:3rem;align-items:center;padding:3rem 0}.part:nth-of-type(even) img{order:-1}.part p{max-width:42ch}main img{display:block;width:min(100%,21rem);height:auto;border-radius:28px;margin:auto}
.go{display:inline-flex;align-items:center;min-height:52px;padding:.4rem 1.6rem;border-radius:99px;background:var(--ink);color:var(--paper);text-decoration:none;font-weight:700}.small{font-size:1rem!important;color:var(--soft);margin-top:.9rem}.care{border-top:1px solid var(--hair);padding:2rem 0;color:var(--soft);max-width:60ch}
.text{max-width:44rem}.text h1{font-size:clamp(2rem,5vw,3rem);margin:1.5rem 0}footer{border-top:1px solid var(--hair);margin-top:3rem;color:var(--soft)}.draft{background:#f6ebc0;color:#1c1a18;text-align:center;padding:.6rem 1rem;font-size:1rem}
@media(max-width:46rem){.top,.part{grid-template-columns:1fr;gap:2rem}.part:nth-of-type(even) img{order:0}}`;

function page(lang, name, body, description) {
  const t = TEXT[lang];
  const base = lang === 'en' ? '/' : '/es/';
  const there = `${lang === 'en' ? '/es/' : '/'}${PAGES[name]}`;
  const title = name === 'home' ? `${t.home}: ${t.line}` : `${t[name]}, ${t.home}`;
  const at = (path) => (about.address ? `${about.address.replace(/\/$/, '')}${path}` : path);
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title)}</title><meta name="description" content="${safe(description)}">${final ? '' : '<meta name="robots" content="noindex">'}
<link rel="alternate" hreflang="${lang}" href="${at(base + PAGES[name])}"><link rel="alternate" hreflang="${lang === 'en' ? 'es' : 'en'}" href="${at(there)}"><link rel="icon" href="/icon.png"><link rel="stylesheet" href="/style.css">
<meta property="og:title" content="${safe(title)}"><meta property="og:description" content="${safe(description)}"></head><body>
${final ? '' : `<div class="draft">${lang === 'en' ? 'A draft. Nothing here is published, and the address and email are proposed.' : 'Un borrador. Nada de esto está publicado, y la dirección y el correo son una propuesta.'}</div>`}
<header><a class="name" href="${base}"><img src="/icon.png" alt="">${t.home}</a><a href="${base}support/">${t.support}</a><a href="${base}privacy/">${t.privacy}</a><a href="${there}" lang="${lang === 'en' ? 'es' : 'en'}">${t.other}</a></header>
<main>${body}</main>
<footer><span>${safe(fill('PUBLISHER'))}</span><a href="${base}privacy/">${t.privacy}</a><a href="${base}support/">${t.support}</a></footer></body></html>
`;
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'fonts'), { recursive: true });
for (const [folder, file] of [['jost/400Regular', 'Jost_400Regular.ttf'], ['karla/400Regular', 'Karla_400Regular.ttf'], ['karla/700Bold', 'Karla_700Bold.ttf']]) copyFileSync(join(ROOT, 'node_modules/@expo-google-fonts', folder, file), join(OUT, 'fonts', file));
copyFileSync(join(ROOT, 'public/icons/icon-192.png'), join(OUT, 'icon.png'));
writeFileSync(join(OUT, 'style.css'), CSS);
for (const [lang, t] of Object.entries(TEXT)) {
  const base = join(OUT, lang === 'en' ? '' : 'es');
  mkdirSync(join(OUT, 'pictures', lang), { recursive: true });
  for (const [file] of t.parts) copyFileSync(join(pictures, t.store, 'iphone', `${file}.png`), join(OUT, 'pictures', lang, `${file}.png`));
  const img = (file, alt) => `<img src="/pictures/${lang}/${file}.png" width="1320" height="2868" alt="${safe(alt)}">`;
  const links = [[about.appStore, t.apple], [about.googlePlay, t.google]].filter(([to]) => to).map(([to, says]) => `<a class="go" href="${safe(to)}">${says}</a>`);
  const go = links.length > 0 ? links.join(' ') : `<a class="go" href="${safe(about.testflight)}">${t.test}</a><p class="small">${t.testNote}</p>`;
  const [first, ...rest] = t.parts;
  const parts = [`<section class="top"><div><h1>${t.line}</h1><p>${t.lead}</p>${go}</div>${img(first[0], first[1])}</section>`, `<div class="lede"><h2>${first[1]}</h2><p>${first[2]}</p></div>`, ...rest.map(([file, title, text]) => `<section class="part"><div><h2>${title}</h2><p>${text}</p></div>${img(file, title)}</section>`), `<p class="care">${t.care}</p>`];
  const write = (name, body, description) => {
    mkdirSync(join(base, PAGES[name]), { recursive: true });
    writeFileSync(join(base, PAGES[name], 'index.html'), page(lang, name, body, description));
  };
  write('home', parts.join('\n'), t.lead);
  for (const [name, file] of [['privacy', 'privacy-policy.md'], ['support', 'support-page.md']]) write(name, `<article class="text">${article(file, t.language)}</article>`, `${t[name]}. ${t.home}.`);
}
console.log(`test-results/store/site${final ? '' : `, a draft. Missing: ${missing.join(', ')}`}`);
