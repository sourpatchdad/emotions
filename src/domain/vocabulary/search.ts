import { FAMILIES, FEELINGS, type Family, type Feeling, type Words } from './feelings';
import { PHRASES } from './phrases';
import { SENSATIONS, type Sensation } from './sensations';

type Language = keyof Words;
type Found = { families: Family[]; feelings: Feeling[]; sensations: Sensation[] };

/** Lowercase, without accents, so "corazon" finds "Corazón". */
export const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** The same without the marks people type for an apostrophe: "don\u00b4t" is "dont". Accent keys are often used for it. */
const joined = (s: string): string => plain(s.replace(/['\u2018\u2019\u02bc\u2032\u00b4`]/g, ''));

/** The most a search shows, so one broad word cannot bury the rest of a sentence. */
const MOST = 8;
/** How many words after "not" it still speaks about: "not feel like I am good enough". */
const REACH = 5;

const listOf = (text: string): ReadonlySet<string> => new Set(text.split(' '));
/** What every "don't", "can't" and "sin" is read as. */
const NOT = listOf('not no');
/** What a doubt anywhere before it hides, because the opposite of what someone means is worse than nothing. */
const PLEASANT = listOf('joy calm connection body.warm-chest body.energized body.warmth body.relaxed-muscles body.still body.slow-breathing');
/** Nothing here fits "they would be better without me". */
const WITHOUT_ME = /^(?=.*\b(better|happier|happy|mejor|feliz|felices|bien)\b).*\b(without me|sin mi)\b|\bmejor me muero\b/;
/**
 * Dying, not being here, or better not. No pleasant word belongs beside these, whatever else is said:
 * "I'd be at peace if I died". Not "dying to see her", "me muero de risa" or someone else who died.
 */
const GRIM = /\b(die(?! (laughing|of laughter))|dying(?! (to|of laughter|laughing))|dead(?! tired)|i died(?! (laughing|of laughter))|(didnt|did not|dont|do not|not|to) exist|stop existing|disappear(ing|ed)?|(not|never) (to )?wake up|morir(me|se)?(?! de (risa|ganas))|muer[oa](?! de (risa|ganas|hambre|sueno|frio|calor))|murier[ao]n?|muert[oa]s?(?! de (risa|ganas|hambre|sueno|frio|calor|cansancio))|existir|existier[ao]n?|desaparec\p{L}*|descans\p{L}* en paz|no (estuviera|estuviese|despertar\p{L}*)|mejor no)\b/u;
/** Put after words that make a pleasant one doubtful. It hides those, and nothing hard: "I barely slept, I'm sad". */
const DOUBT = '~';
type Grammar = {
  /** Said for emphasis or as an article. Passed over, so "really not that happy" reads as "not happy". */
  soft: ReadonlySet<string>;
  /** Turn the words after them around. */
  not: ReadonlySet<string>;
  /** Say that something is not so, or that "not" is not so: "I should be happy", "I wish I wasn't sad". */
  wish: ReadonlySet<string>;
  /** What "not" was about ends here: "I don't know why I'm sad", "not happy but calm". */
  stop: ReadonlySet<string>;
  /** The only words, beside a comma, that end a doubt about something pleasant. */
  clear: ReadonlySet<string>;
  /** Wanting, missing or having been something, which is not being it. */
  hope: RegExp;
  /** Parts of the body, when they come first or after one of `my`. */
  parts: ReadonlySet<string>;
  my: ReadonlySet<string>;
  /** Say nothing about which feeling it is. */
  filler: ReadonlySet<string>;
  /** Begins a new thought about oneself, even with no comma: "I'm not mad I'm sad". */
  self: RegExp;
  /** Begins one about something else, so no "not good" is read across it: "no complaints life is good". */
  other: RegExp;
  /** Other ways to write the same word. A map, because people may type "constructor". */
  same: ReadonlyMap<string, string>;
  /** Turns of phrase that would mislead, put plainly. */
  tidy: (text: string) => string;
  /** One form for the endings that change nothing. In a phrase, "wanted" is not "want". */
  root: (word: string, inPhrase?: boolean) => string;
};

const GRAMMAR: Record<Language, Grammar> = {
  en: {
    soft: listOf('a an the that really just so very even ever kinda sorta totally completely absolutely super pretty quite also always actually honestly lately today anymore'),
    not: listOf('not never nobody nothing'),
    wish: listOf('should wish'),
    stop: listOf('| but and because why how what if when until just only know stop help wait believe now'),
    clear: listOf('| but now'),
    hope: /\b(want|wanted|need|try|trying|hope) to (be|feel)$|\b(miss|missed) (being|feeling|feel)$|\bused to$/,
    parts: listOf('stomach belly tummy gut chest heart throat face eyes jaw forehead shoulders neck hands'),
    my: listOf('my the'),
    filler: listOf('i me my myself he she they we you it its this am is are was were be been being and or but of to in on at for with do does did have has had feel like right now why what how who about over some something someone get getting got all keep want wanted'),
    self: /^i (am|feel)$/,
    other: /^(he|she|we|they|you|it|life|everything|all) (is|are|was|were|feels?)$/,
    same: new Map([
      ...[['im', 'i am'], ['ive', 'i have'], ['its', 'it is'], ['hes', 'he is'], ['shes', 'she is'], ['theyre', 'they are'], ['youre', 'you are'], ['whats', 'what is'], ['felt', 'feel']] as const,
      ...'no without cannot dont doesnt didnt cant couldnt wont wouldnt isnt arent wasnt werent havent hasnt hadnt aint'.split(' ').map((w) => [w, 'not'] as const),
    ]),
    tidy: (text) =>
      text
        .replace(/\bno one\b/g, 'nobody')
        .replace(/^(i (dont|do not) know|idk)$/, 'not sure')
        // "I don't feel like I am good enough" is one thought.
        .replace(/\b(dont|do not|didnt|never) (really )?(think|feel like|feel) (that )?(im|i am|i was)\b/g, 'not')
        .replace(/\b(kind of|sort of|a (bit|little|lot)|at all|right now)\b/g, ' ')
        // "Couldn't be more proud", "couldn't be happier" and "haven't been this happy" all mean very.
        .replace(/\b(couldnt|could not|cant|cannot) (be|feel) (any )?(more |(\p{L}{3,}?)(i?)er\b)/gu, (_, _not, verb, _any, _more, word, i) => `could ${verb} ${word ? word + (i && 'y') : ''} `)
        .replace(/\bnever (been|felt|had) (so|this|more)\b/g, '$1')
        .replace(/\bgood for nothing\b/g, 'worthless')
        // It is over, wished for, put on, or gone.
        .replace(/\b(was|felt) (?=[^|]*\buntil\b)|\b(hard to|far from|pretend(ing|ed)?|fak(e|ing|ed)|supposed to|if only|would (be|feel)|id (be|feel)|hardly|barely|rarely|seldom|neither|nor|less|(lost|lose|losing|stole|took|ruined) (my|the|all)|stopped|doubt|anything but|instead of)\b/g, `$& ${DOUBT} `)
        .replace(/\b(havent|have not|hasnt|has not) (been|felt) this\b/g, 'have $2'),
    root: (w, inPhrase) => (w.length > 5 ? w.replace(inPhrase ? /(ing|ly|es|([^s])s)$/ : /(ing|ed|ly|es|([^s])s)$/, '$2') : w.length > 4 ? w.replace(/([^s])s$/, '$1') : w),
  },
  es: {
    soft: listOf('un una el la los las muy mucho mucha tan ya hoy super bastante realmente absolutamente siempre todavia aun tambien solamente'),
    not: listOf('no nunca nadie nada'),
    wish: listOf('deberia quisiera ojala'),
    stop: listOf('| pero sino y porque que si cuando como aunque se solo parar paro dejar dejo creer ahora'),
    clear: listOf('| pero ahora'),
    hope: /\b(quiero|quisiera|queria|necesito|extrano|solia) (ser|estar|sentir(me)?)$/,
    parts: listOf('estomago panza barriga pecho corazon garganta cara ojos mandibula frente hombros cuello manos'),
    my: listOf('mi mis el la los las'),
    filler: listOf('yo me mi mis estoy esta estan soy es son de del que y o en con por para siento siente tengo tiene hay como algo alguien lo le se te tu ahora poco mas pero cuando porque he ha quiero'),
    self: /^(estoy|soy|ando|tengo) |^me siento$/,
    other: /^(esta|estan|es|son|todo|la vida)\b/,
    same: new Map([['sin', 'no'], ['ni', 'no'], ['jamas', 'nunca'], ['tampoco', 'no']]),
    tidy: (text) =>
      text
        .replace(/\bun poco\b/g, ' ')
        .replace(/^(yo )?no se$/, 'no seguro')
        // "No creo que soy suficiente" is one thought.
        .replace(/\bno (me )?(creo|siento|pienso|parece) que( (soy|estoy|sea|este))?\b/g, 'no')
        // "Me quiero ir" is "quiero irme", and nothing about being loved.
        .replace(/\b(me|te|se|nos|lo|la|le|los|las|les) (quiero|quiere|quieren|quisiera|puedo|puede|podria|pude|voy a|va a|van a|tengo que) (\p{L}*[aei]r)\b/gu, '$2 $3$1')
        // "No puedo estar más feliz" and "hace mucho que no estaba tan feliz" both mean very.
        .replace(/\bno (puedo|puede|podria|podia|pude) (estar|ser|sentir)(me|se)? mas\b/g, '$1 $2$3')
        .replace(/\bnunca (me )?(habia|he) (estado|sido|sentido) (tan|mas)\b/g, '$1$2 $3')
        // It is over, wished for, put on, or gone.
        .replace(/\b(estaba|era|sentia) (?=[^|]*\bhasta que\b)|\b(antes(?! de)|me gustaria|echo de menos|me cuesta|lejos de|fing\p{L}+|finjo|tendria que|seria|estaria|apenas|perdi|perdio|faltan?|deje de|dejo de|dudo|en vez de)\b/gu, `$& ${DOUBT} `)
        .replace(/\b(hac(?:e|ia) (?:\p{L}+ ){1,3}que) no (me )?(sentia|estaba|era) tan\b/gu, '$1 $2$3')
        // "Bien cansada" is very tired, and nothing about being well.
        .replace(/\bbien (?=\p{L}+[aio]d[oa]s?\b|\p{L}+os[oa]s?\b|tristes?\b|mal\b|hart[oa]s?\b)/gu, ' '),
    // One word for "cansado", "cansada" and "cansadas". Never for "quiero" and "quiere".
    root: (w) => (w.length > 4 ? w.replace(/s$/, '').replace(/([aio]d|os)[oa]$/, '$1') : w),
  },
};

type Said = {
  word: string;
  exact: string;
  raw: string;
  before: string;
  /** A "not" speaks about it, so a hard word here is not what they mean. */
  denied: boolean;
  /** So close to a "not" that "not happy" can be read here. */
  near: boolean;
  /** How many a "not" stand before it, since the last comma or "but". A wish counts as two. */
  doubts: number;
};

/** Marks that do not end a thought: 'not "happy"', "not (really) happy", "not... happy". */
const QUIET = /[-"\u201c\u201d\u00ab\u00bb()[\]*_\u2026]|\.{2,}/g;

/** The words of a sentence, and which of them a "not" speaks about. Other punctuation is kept as "|". */
function read(text: string, lang: Language): Said[] {
  const g = GRAMMAR[lang];
  const said: Said[] = [];
  let denied = 0;
  let near = 0;
  let doubts = 0;
  let wished = false;
  let before = '';
  const words = g
    .tidy(joined(text).replace(QUIET, ' ').replace(/[^\p{L}\p{N}\s]+/gu, ' | ').replace(/\s+/g, ' ').trim())
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((w) => (g.same.get(w) ?? w).split(' '));
  words.forEach((raw, i) => {
    if (raw === DOUBT) return void (doubts += 2);
    const start = `${raw} ${words[i + 1] ?? ''}`;
    const own = g.self.test(start);
    // "No estoy" is one thought. "No comí estoy mal" is two.
    if (own && (near < REACH || lang === 'en')) denied = near = 0;
    if (g.other.test(start) && near < REACH) near = 0;
    if (g.clear.has(raw)) doubts = 0;
    const turns = g.not.has(raw) || g.wish.has(raw);
    if (turns || !g.soft.has(raw)) said.push({ word: g.root(raw), exact: g.root(raw, true), raw, before, denied: !turns && denied > 0, near: !turns && near > 0, doubts });
    if (turns) {
      // "I wish I wasn't sad" says that they are.
      const undone = wished && g.not.has(raw);
      wished = g.wish.has(raw);
      denied = near = undone ? 0 : REACH;
      doubts += wished ? 2 : 1;
    } else if (g.stop.has(raw)) {
      denied = near = 0;
      wished = false;
    } else if (!g.soft.has(raw)) {
      denied = Math.max(0, denied - 1);
      near = Math.max(0, near - 1);
    }
    if (g.hope.test(`${words[i - 2] ?? ''} ${before} ${raw}`)) {
      doubts += 2;
      near = 0;
    }
    before = raw;
  });
  // "So-so" is nothing but such words, and still says something.
  return said.length > 0 ? said : words.map((raw) => ({ word: raw, exact: raw, raw, before: '', denied: false, near: false, doubts: 0 }));
}

type Entry = {
  id: string;
  /** Family whose turn it takes, or "body". */
  home: string;
  /** Starts with "not": the rest is found where a "not" speaks about it. */
  denied: boolean;
  words: readonly string[];
  /** The words may stand anywhere: "my chest feels tight" is a tight chest. */
  loose: boolean;
  text: string;
  /** 0 a name or a phrase, 1 another word for it, 2 a word for its whole family. */
  rank: number;
  /** Place in its list. The closest come first. */
  place: number;
};
type Item = { id: string; kind: keyof Found; mentions: ReadonlySet<string> };
type Index = { entries: Entry[]; byFirst: Map<string, Entry[]>; loose: Entry[]; items: Map<string, Item> };

function build(lang: Language): Index {
  const g = GRAMMAR[lang];
  const entries: Entry[] = [];
  const items = new Map<string, Item>();
  const parse = (text: string) => {
    const said = read(text, lang);
    const denied = said.length > 1 && NOT.has(said[0].word);
    const words = denied ? said.slice(1) : said;
    // A single word is found in any of its forms, a phrase as it is said.
    return { text: plain(text), denied, words: words.map((s) => (words.length > 1 || denied ? s.exact : s.word)) };
  };
  const add = (id: string, home: string, said: ReturnType<typeof parse>, place: number, rank?: number) => {
    if (said.words.length > 0) entries.push({ ...said, id, home, place, rank: rank ?? (said.words.length > 1 ? 0 : 1), loose: false });
  };
  const split = (list?: Words) => (list?.[lang] ?? '').split(/,\s*/).filter(Boolean);
  const mentions = (...texts: string[]) => new Set(texts.flatMap((t) => read(t, lang)).filter((s) => !s.denied).map((s) => s.word));

  for (const f of FAMILIES) {
    items.set(f.id, { id: f.id, kind: 'families', mentions: new Set() });
    [f.name[lang], ...split(f.also)].map(parse).forEach((said, i) => {
      add(f.id, f.id, said, i, 1);
      FEELINGS.filter((x) => x.family === f.id).forEach((x, n) => add(x.id, f.id, said, n, 2));
    });
  }
  for (const f of FEELINGS) {
    items.set(f.id, { id: f.id, kind: 'feelings', mentions: mentions(f.name[lang], f.also?.[lang] ?? '', f.meaning[lang]) });
    add(f.id, f.family, parse(f.name[lang]), 0, 0);
    split(f.also).forEach((text, i) => add(f.id, f.family, parse(text), i));
  }
  for (const s of SENSATIONS) {
    items.set(s.id, { id: s.id, kind: 'sensations', mentions: mentions(s.name[lang], s.also?.[lang] ?? '', s.meaning[lang]) });
    add(s.id, 'body', parse(s.name[lang]), 0, 0);
    split(s.also).forEach((text, i) => add(s.id, 'body', parse(text), i));
  }
  // Only these may be said in any order, so the words that tell nothing are left out of them.
  for (const e of entries) {
    const telling = e.words.filter((w) => !g.filler.has(w));
    if (e.home === 'body' && !e.denied && telling.length > 1) Object.assign(e, { words: telling, loose: true });
  }
  const homeOf = new Map(entries.map((e) => [e.id, e.home]));
  for (const [phrases, ids] of PHRASES[lang]) {
    for (const said of phrases.split(/,\s*/).map(parse)) ids.forEach((id, i) => add(id, homeOf.get(id)!, said, i, 0));
  }
  const byFirst = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.loose) continue;
    const list = byFirst.get(e.words[0]);
    if (list) list.push(e);
    else byFirst.set(e.words[0], [e]);
  }
  return { entries, byFirst, loose: entries.filter((e) => e.loose), items };
}
const built: Partial<Record<Language, Index>> = {};

type Match = Pick<Entry, 'id' | 'home' | 'rank' | 'place'> & { denied?: boolean; at: readonly number[] };

/** What the words of a sentence say, each read in the longest phrase it is part of. */
function matches(said: readonly Said[], { byFirst, loose }: Index): Match[] {
  const found: Match[] = [];
  said.forEach((s, i) => {
    for (const first of new Set([s.word, s.exact])) {
      for (const e of byFirst.get(first) ?? []) {
        const form = e.words.length > 1 || e.denied ? 'exact' : 'word';
        if ((e.denied ? s.near : !s.denied) && e.words.every((w, n) => said[i + n]?.[form] === w)) found.push({ ...e, at: e.words.map((_, n) => i + n) });
      }
    }
  });
  for (const e of loose) {
    const at = e.words.map((w) => said.findIndex((s) => (s.exact === w || s.word === w) && !s.denied));
    if (!at.includes(-1)) found.push({ ...e, at });
  }
  return found.filter((m) => !found.some((longer) => longer.at.length > m.at.length && m.at.every((i) => longer.at.includes(i))));
}

/**
 * Words that may be what someone means, likeliest first, and never more than a screen of them.
 *
 * It looks for whole phrases before single words, and a word inside a phrase is not read again on
 * its own: "left alone" says nothing about being lonely. A word after "not" is left out, and may
 * find another: "not happy". Each thing a sentence says then takes a turn, so both sides of "good
 * but also nervous" are there. When it says nothing the app knows, nothing is what comes back.
 */
export function searchWords(query: string, lang: Language): Found {
  const g = GRAMMAR[lang];
  const index = (built[lang] ??= build(lang));
  if (WITHOUT_ME.test(plain(query))) return { families: [], feelings: [], sensations: [] };
  const said = read(query, lang);
  let found = matches(said, index);
  const { entries, items } = index;

  // A part of the body brings what can be felt there, after what was said about it.
  said.forEach((s, i) => {
    const inPhrase = found.some((m) => m.home !== 'body' && m.at.length > 1 && m.at.includes(i));
    if (!g.parts.has(s.raw) || inPhrase || !(i === 0 || g.my.has(s.before))) return;
    const here = [...items.values()].filter((x) => x.kind === 'sensations' && x.mentions.has(s.word));
    // "My heart is not racing" is no reason to ask about the heart.
    if (here.some((x) => said.some((o) => o.denied && o !== s && x.mentions.has(o.word)))) return;
    for (const x of here) found.push({ id: x.id, home: 'body', rank: 2, place: 0, at: [i] });
  });

  // A word still being typed finds what it begins.
  const last = said.at(-1);
  const typing = last && /[\p{L}\p{N}]$/u.test(query) && !last.denied && !g.not.has(last.raw) && !g.filler.has(last.raw) && !found.some((m) => m.at.includes(said.length - 1));
  if (typing && (said.length === 1 || last.raw.length > 3)) {
    for (const e of entries) if (!e.denied && e.words.length === 1 && e.text.startsWith(last.raw)) found.push({ ...e, at: [said.length - 1] });
  }
  // Every "not" on its own begins too much to say anything.
  const onlyNot = said.length === 1 && NOT.has(said[0].word);
  if (found.length === 0 && said.length > 0 && !onlyNot) {
    const typed = plain(query);
    const telling = said.filter((s) => s.word !== '|' && !NOT.has(s.word) && !g.filler.has(s.raw));
    // Words that are only part of a phrase or a meaning. One in common is too little: a sentence needs all of its own.
    if (telling.length > 0 && !telling.some((s) => s.denied)) {
      for (const x of items.values()) if (telling.every((s) => x.mentions.has(s.word))) found.push({ id: x.id, home: 'meaning', rank: 1, place: 0, at: [said.lastIndexOf(telling.at(-1)!)] });
    }
    // A phrase still being typed.
    if (found.length === 0 && telling.length > 0) {
      const begun = [`${typed} `, typed].map((start) => entries.filter((e) => typed.length > 1 && e.text.startsWith(start))).find((x) => x.length > 0);
      for (const e of begun ?? []) found.push({ ...e, at: [0] });
    }
  }

  // After a doubt nothing pleasant is shown, unless the doubt is its own: "not bad", "can't wait".
  const grim = GRIM.test(joined(query));
  const pleasant = (m: Match) => PLEASANT.has(m.id) || PLEASANT.has(m.id.split('.')[0]) || PLEASANT.has(m.home);
  found = found.filter((m) => !pleasant(m) || (!grim && said[m.at[0]].doubts === (m.denied ? 1 : 0)));

  const turns = new Map<string, Match[]>();
  for (const m of found.sort((a, b) => a.rank - b.rank || a.at[0] - b.at[0] || a.place - b.place)) {
    const key = `${m.at[0]} ${m.home}`;
    turns.set(key, [...(turns.get(key) ?? []), m]);
  }
  const picked = new Set<string>();
  while (picked.size < MOST && turns.size > 0) {
    for (const [key, list] of turns) {
      const next = list.find((m) => !picked.has(m.id));
      if (!next) turns.delete(key);
      else if (picked.size < MOST) picked.add(next.id);
    }
  }
  const of = <T extends { id: string }>(all: readonly T[]) => [...picked].flatMap((id) => all.find((x) => x.id === id) ?? []);
  return { families: of(FAMILIES), feelings: of(FEELINGS), sensations: of(SENSATIONS) };
}
