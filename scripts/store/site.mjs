// Makes the website of the app: a first page, the privacy policy and the support page, in English and in Spanish.
//
//   node scripts/store/site.mjs            a draft to look at, with what is missing marked
//   node scripts/store/site.mjs --final    the real one. It stops while anything in store/site/site.json is missing
//
// The policy and the support page come from docs/privacy-policy.md and docs/support-page.md, so there is one text of each. It writes
// test-results/store/site and puts nothing online: Nathan decides where it goes. The pages load nothing from anyone else and set nothing.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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
const source = final ? 'native' : existsSync(join(ROOT, 'test-results/store/native')) ? 'native' : 'browser';
const pictures = join(ROOT, `test-results/store/${source}`);
const land = join(ROOT, 'test-results/store/land');
if (!existsSync(pictures) || !existsSync(land)) {
  console.error(`There are no pictures yet. Run: node scripts/store/shots/shoot.mjs, then node scripts/store/shots/compose.mjs land`);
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
    lead: 'Find words for what you feel, and for where in your body you feel it. Keep them in an illustrated journal that stays on your device.',
    test: 'Try the beta on iPhone or iPad', testNote: 'It opens in TestFlight, Apple\'s app for trying apps early.', apple: 'Get it on the App Store', google: 'Get it on Google Play',
    film: ['Half a minute of it', 'One check-in, from turning the wheel to looking back at the month.', 'The film has no sound. It shows a check-in, the journal and a month of patterns.', 'Play the film'],
    day: ['Turn the wheel until a word fits', 'There are 68 feelings and 32 body sensations. Hold a word to read what it means. Pick one, or several from any color. If none fits, describe it your own way.'],
    evening: ['Every moment keeps its own light', 'Each check-in gets a painting in the colors of what you felt and the light of the hour. Later, a month of them shows you which days, which feelings and where in your body. It counts, and never scores.'],
    night: ['Your feelings stay yours', 'There is no account, and there are no ads and no analytics. Your check-ins are kept on your device. Something leaves only when you share it, save a copy or back up your device.', 'Read the privacy policy'],
    shots: { '2-find-the-words': 'The wheel open on the feelings that belong to Joy.', '3-listen-to-your-body': 'Excited and Racing heart picked, ready to save.', '4-every-moment': 'The journal, each check-in in the colors of its feelings.', '6-a-space-for-your-thoughts': 'One check-in, with its note, the body and a painting of the evening.', '5-patterns-in-color': 'A month in color, and where in the body it was felt.' },
    care: 'Somatic Canvas is for noticing and naming what you feel. It does not diagnose or treat anything and does not replace professional care. In an emergency, contact your local emergency number. In the United States or Canada, call or text 988.',
    privacy: 'Privacy', support: 'Support', home: 'Somatic Canvas', skip: 'Skip to the page',
  },
  es: {
    store: 'es-MX', language: 'Spanish', other: 'English', line: 'El arte de sentir',
    lead: 'Encuentra palabras para lo que sientes y para el lugar del cuerpo donde lo sientes. Guárdalas en un diario ilustrado que se queda en tu dispositivo.',
    test: 'Prueba la beta en iPhone o iPad', testNote: 'Se abre en TestFlight, la aplicación de Apple para probar otras antes de que salgan.', apple: 'Descárgala en el App Store', google: 'Descárgala en Google Play',
    film: ['Medio minuto para conocerla', 'Un registro, desde girar la rueda hasta mirar el mes completo.', 'El video no tiene sonido y sus textos están en inglés. Muestra un registro, el diario y un mes de patrones.', 'Reproducir el video'],
    day: ['Gira la rueda hasta que una palabra encaje', 'Hay 68 sentimientos y 32 sensaciones del cuerpo. Mantén el dedo en una palabra para leer qué significa. Elige una, o varias de cualquier color. Si ninguna encaja, descríbelo a tu manera.'],
    evening: ['Cada momento guarda su propia luz', 'Cada registro recibe una pintura con los colores de lo que sentiste y la luz de esa hora. Después, un mes de registros te muestra qué días, qué sentimientos y en qué parte del cuerpo. Cuenta, y nunca califica.'],
    night: ['Lo que sientes es tuyo', 'No hay cuenta, ni anuncios, ni análisis de uso. Tus registros se guardan en tu dispositivo. Algo sale solo cuando lo compartes, guardas una copia o respaldas tu dispositivo.', 'Leer la política de privacidad'],
    shots: { '2-find-the-words': 'La rueda abierta en los sentimientos que pertenecen a Alegría.', '3-listen-to-your-body': 'Entusiasmo y Corazón acelerado elegidos, listos para guardar.', '4-every-moment': 'El diario, cada registro con los colores de lo que se sintió.', '6-a-space-for-your-thoughts': 'Un registro, con su nota, el cuerpo y una pintura de la tarde.', '5-patterns-in-color': 'Un mes en color, y en qué parte del cuerpo se sintió.' },
    care: 'Somatic Canvas sirve para notar y nombrar lo que sientes. No diagnostica ni trata nada, y no sustituye la atención profesional. En una emergencia, llama al número de emergencias de tu zona. En Estados Unidos, llama al 988 y marca 2.',
    privacy: 'Privacidad', support: 'Ayuda', home: 'Somatic Canvas', skip: 'Ir al contenido',
  },
};
const PAGES = { home: '', privacy: 'privacy/', support: 'support/' };

// The page is one day: sunrise over the wheel, noon, dusk and night. Each part has the land of its hour, as the app draws it.
const CSS = `@font-face{font-family:Jost;src:url(/fonts/Jost_400Regular.ttf);font-display:swap}@font-face{font-family:Karla;src:url(/fonts/Karla_400Regular.ttf);font-display:swap}@font-face{font-family:Karla;font-weight:700;src:url(/fonts/Karla_700Bold.ttf);font-display:swap}
:root{--paper:#fbfaf7;--ink:#1c1a18;--soft:#5b5754;--hair:#dcd7ce;--edge:max(1.5rem,calc((100vw - 74rem)/2));color-scheme:light dark}@media(prefers-color-scheme:dark){:root{--paper:#17140f;--ink:#f1ece4;--soft:#b8b0a5;--hair:#3b362e}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--paper);color:var(--ink);font:1.125rem/1.6 Karla,sans-serif;overflow-x:hidden}a{color:inherit;text-underline-offset:.2em}::selection{background:#f0c983;color:#1c1a18}:focus-visible{outline:2px solid;outline-offset:4px;border-radius:4px}
.skip{position:absolute;left:-99rem}.skip:focus{left:1rem;top:1rem;background:var(--paper);padding:.6rem 1rem;z-index:3}
header{position:relative;z-index:2;display:flex;flex-wrap:wrap;align-items:center;gap:0 1.75rem;padding:1rem var(--edge)}header a,footer a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}header a:hover,footer a:hover{text-decoration:underline}header .name{gap:.65rem;font:1.35rem Jost;margin-right:auto}header img{width:36px;height:36px;border-radius:9px}
h1,h2{font-family:Jost;font-weight:400;line-height:1.1;text-wrap:balance;letter-spacing:-.015em;margin:0}h1{font-size:clamp(3rem,8vw,6rem)}h2{font-size:clamp(2.1rem,4.6vw,3.6rem)}p{margin:0;text-wrap:pretty}
.go{display:inline-flex;text-align:center;align-items:center;justify-content:center;min-height:54px;padding:.4rem 1.75rem;border-radius:99px;background:var(--ink);color:var(--paper);text-decoration:none;font-weight:700;transition:transform .2s cubic-bezier(.16,1,.3,1)}.go:active{transform:scale(.98)}.small{font-size:1rem;color:var(--soft)}
.sunrise{position:relative;overflow:hidden;text-align:center;padding:clamp(1.5rem,5vh,4rem) 1.5rem 0}.sunrise>:not(.wheel){position:relative;z-index:1}.sunrise .lead{max-width:35rem;margin:1.1rem auto 1.75rem;font-size:clamp(1.15rem,1.7vw,1.35rem)}.sunrise .small{margin-top:.7rem}
.wheel{width:max(100vw,58rem);margin:calc(max(100vw,58rem)*-.17) 0 0 calc(50% - max(100vw,58rem)/2);height:calc(max(100vw,58rem)*.56);overflow:hidden}.wheel img{display:block;width:100%;height:auto}
@media(prefers-reduced-motion:no-preference){.wheel img{animation:rise 1.4s cubic-bezier(.16,1,.3,1)}@keyframes rise{from{transform:translateY(9%)}}}
.film{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,23rem);gap:clamp(2rem,8vw,8rem);align-items:center;padding:clamp(4rem,10vw,8rem) var(--edge)}.film h2+p{margin:1.1rem 0;font-size:1.25rem;max-width:30ch}.film video{display:block;width:100%;aspect-ratio:9/16;border-radius:30px;background:#fbfaf7;border:1px solid var(--hair)}
.hour{position:relative;overflow:hidden;color:#1c1a18;background:#fbfaf7 bottom center/max(100%,90rem) auto no-repeat;padding:clamp(4rem,9vw,7.5rem) var(--edge) 0}.hour .says{max-width:46rem}.hour .says p{margin-top:1.1rem;font-size:1.25rem;max-width:56ch}
.noon{background-image:url(/land/sun.jpg);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:clamp(2rem,5vw,5rem)}.noon .says{padding-bottom:26rem}.dusk{background-image:url(/land/dusk.jpg)}.dusk .says{margin:0 auto;text-align:center}.dusk .says p{margin-inline:auto}
.phones{display:flex;gap:clamp(1rem,2.5vw,2.25rem);align-items:flex-end}.dusk .phones{justify-content:center;margin-top:3.5rem}.phone{flex:none;width:clamp(15rem,21vw,18.5rem);margin:0;border:9px solid #1c1a18;border-bottom:0;border-radius:46px 46px 0 0;overflow:hidden;background:#fbfaf7;aspect-ratio:1/1.9}.phone img{display:block;width:100%;height:auto}.noon .phone:first-child,.dusk .phone:nth-child(odd){aspect-ratio:1/1.66}
.moon{color:#f1ece4;background:#17140f url(/land/moon.jpg) bottom center/max(100%,90rem) auto no-repeat;padding-bottom:clamp(15rem,26vw,24rem);--ink:#f1ece4;--paper:#17140f;--soft:#cfc9d6}.moon .says{max-width:42rem}.moon .says p+p{font-size:1.125rem}.moon .go{margin-top:2.25rem}.moon .small{margin-top:.7rem!important;font-size:1rem!important}
.care{padding:3rem var(--edge)}.care p{max-width:68ch;color:var(--soft)}footer{display:flex;flex-wrap:wrap;align-items:center;gap:0 1.75rem;padding:.75rem var(--edge) 2rem;color:var(--soft)}footer span{margin-right:auto}
.text{max-width:44rem;margin:0 auto;padding:1.5rem 1.5rem 4rem}.text h1{font-size:clamp(2rem,5vw,3rem);margin:1.5rem 0}.text p,.text ul{margin:0 0 1rem}.draft{background:#f6ebc0;color:#1c1a18;text-align:center;padding:.5rem 1rem;font-size:1rem}
@media(max-width:60rem){.film,.noon{grid-template-columns:minmax(0,1fr)}.film video{max-width:21rem;margin:auto}.noon .says{padding-bottom:0}.hour{padding-inline:1.5rem}.noon .phones{justify-content:center;gap:1rem}.noon .phone{width:min(44vw,17rem);border-width:7px;border-radius:34px 34px 0 0}.dusk .phones{margin:2.5rem -1.5rem 0;padding-inline:1.5rem;justify-content:safe center;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.dusk .phone{scroll-snap-align:center;width:min(66vw,17rem)}.noon{background-position:18% bottom}.moon{background-size:max(100%,60rem) auto;padding-bottom:26rem}}
@media(max-width:30rem){header{gap:0 1.1rem;font-size:1rem}header .name{width:100%}.go{width:100%}}`;

function page(lang, name, body, description) {
  const t = TEXT[lang];
  const base = lang === 'en' ? '/' : '/es/';
  const there = `${lang === 'en' ? '/es/' : '/'}${PAGES[name]}`;
  const title = name === 'home' ? `${t.home}: ${t.line}` : `${t[name]}, ${t.home}`;
  const at = (path) => (about.address ? `${about.address.replace(/\/$/, '')}${path}` : path);
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title)}</title><meta name="description" content="${safe(description)}">${final ? '' : '<meta name="robots" content="noindex">'}
<link rel="alternate" hreflang="${lang}" href="${at(base + PAGES[name])}"><link rel="alternate" hreflang="${lang === 'en' ? 'es' : 'en'}" href="${at(there)}"><link rel="icon" href="/icon.png"><link rel="stylesheet" href="/style.css">
<meta property="og:title" content="${safe(title)}"><meta property="og:description" content="${safe(description)}"></head><body><a class="skip" href="#page">${t.skip}</a>
${final ? '' : `<div class="draft">${lang === 'en' ? 'A draft. Nothing here is published, and the address and email are proposed.' : 'Un borrador. Nada de esto está publicado, y la dirección y el correo son una propuesta.'}</div>`}
<header><a class="name" href="${base}"><img src="/icon.png" alt="">${t.home}</a><a href="${base}support/">${t.support}</a><a href="${base}privacy/">${t.privacy}</a><a href="${there}" lang="${lang === 'en' ? 'es' : 'en'}">${t.other}</a></header>
<main id="page">${body}</main>
<footer><span>${safe(fill('PUBLISHER'))}</span><a href="${base}privacy/">${t.privacy}</a><a href="${base}support/">${t.support}</a></footer></body></html>
`;
}

rmSync(OUT, { recursive: true, force: true });
for (const folder of ['fonts', 'land', 'film']) mkdirSync(join(OUT, folder), { recursive: true });
for (const file of readdirSync(land)) copyFileSync(join(land, file), join(OUT, 'land', file));
for (const file of ['somatic-canvas.mp4', 'somatic-canvas.jpg']) copyFileSync(join(ROOT, 'docs/film', file), join(OUT, 'film', file));
for (const [folder, file] of [['jost/400Regular', 'Jost_400Regular.ttf'], ['karla/400Regular', 'Karla_400Regular.ttf'], ['karla/700Bold', 'Karla_700Bold.ttf']]) copyFileSync(join(ROOT, 'node_modules/@expo-google-fonts', folder, file), join(OUT, 'fonts', file));
copyFileSync(join(ROOT, 'public/icons/icon-192.png'), join(OUT, 'icon.png'));
writeFileSync(join(OUT, 'style.css'), CSS);
for (const [lang, t] of Object.entries(TEXT)) {
  const base = join(OUT, lang === 'en' ? '' : 'es');
  mkdirSync(join(OUT, 'pictures', lang), { recursive: true });
  for (const file of Object.keys(t.shots)) copyFileSync(join(pictures, t.store, 'iphone', `${file}.png`), join(OUT, 'pictures', lang, `${file}.png`));
  const phones = (...files) => `<div class="phones">${files.map((file) => `<figure class="phone"><img src="/pictures/${lang}/${file}.png" width="1320" height="2868" loading="lazy" alt="${safe(t.shots[file])}"></figure>`).join('')}</div>`;
  const links = [[about.appStore, t.apple], [about.googlePlay, t.google]].filter(([to]) => to).map(([to, says]) => `<a class="go" href="${safe(to)}">${says}</a>`);
  const go = links.length > 0 ? links.join(' ') : `<a class="go" href="${safe(about.testflight)}">${t.test}</a><p class="small">${t.testNote}</p>`;
  const says = ([title, text]) => `<h2>${title}</h2><p>${text}</p>`;
  const parts = [
    `<section class="sunrise"><h1>${t.line}</h1><p class="lead">${t.lead}</p>${go}<div class="wheel"><picture><source media="(prefers-color-scheme: dark)" srcset="/land/wheel-night-${lang}.jpg"><img src="/land/wheel-morning-${lang}.jpg" alt=""></picture></div></section>`,
    `<section class="film"><div>${says(t.film)}<p class="small">${t.film[2]}</p></div><video controls playsinline preload="metadata" poster="/film/somatic-canvas.jpg" aria-label="${t.film[3]}"><source src="/film/somatic-canvas.mp4" type="video/mp4"></video></section>`,
    `<section class="hour noon"><div class="says">${says(t.day)}</div>${phones('2-find-the-words', '3-listen-to-your-body')}</section>`,
    `<section class="hour dusk"><div class="says">${says(t.evening)}</div>${phones('4-every-moment', '6-a-space-for-your-thoughts', '5-patterns-in-color')}</section>`,
    `<section class="hour moon"><div class="says">${says(t.night)}<p><a href="${lang === 'en' ? '/' : '/es/'}privacy/">${t.night[2]}</a></p>${go}</div></section>`,
    `<section class="care"><p>${t.care}</p></section>`,
  ];
  const write = (name, body, description) => {
    mkdirSync(join(base, PAGES[name]), { recursive: true });
    writeFileSync(join(base, PAGES[name], 'index.html'), page(lang, name, body, description));
  };
  write('home', parts.join('\n'), t.lead);
  for (const [name, file] of [['privacy', 'privacy-policy.md'], ['support', 'support-page.md']]) write(name, `<article class="text">${article(file, t.language)}</article>`, `${t[name]}. ${t.home}.`);
}
console.log(`test-results/store/site${final ? '' : `, a draft. Missing: ${missing.join(', ')}`}`);
