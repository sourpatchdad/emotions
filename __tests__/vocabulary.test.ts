import { AREAS, FAMILIAR, FAMILIES, FEELINGS, SENSATIONS, familyOf, feelingsIn, findFeeling, mayBeUrgent, findSensation, meaningOf, nameOf, plain, searchWords, sensationKey, suggestedFeelings } from '../src/domain/vocabulary';
import { PHRASES } from '../src/domain/vocabulary/phrases';
import { SUGGESTIONS } from '../src/domain/vocabulary/suggestions';
import { EARLIER_SIGNALS } from '../src/domain/vocabulary/earlierSignals';

const ALL = [...FAMILIES, ...FEELINGS, ...SENSATIONS];
const LANGS = ['en', 'es'] as const;
const repeated = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);

it('gives every word one id, a home, and words in both languages', () => {
  expect(repeated(ALL.map((x) => x.id))).toEqual([]);
  expect(FEELINGS.filter((f) => !FAMILIES.some((x) => x.id === f.family))).toEqual([]);
  expect(SENSATIONS.filter((s) => !AREAS.some((a) => a.id === s.area))).toEqual([]);
  const blank = ALL.flatMap((x) => LANGS.filter((l) => !x.name[l].trim() || !x.meaning[l].trim()).map((l) => `${x.id} ${l}`));
  expect(blank).toEqual([]);
});

it.each(LANGS)('uses each name once (%s)', (lang) => {
  expect(repeated([...FAMILIES, ...FEELINGS].map((x) => plain(x.name[lang])))).toEqual([]);
  expect(repeated(SENSATIONS.map((x) => plain(x.name[lang])))).toEqual([]);
});

it('explains every word in one plain sentence', () => {
  const odd = ALL.flatMap((x) => LANGS.map((l) => x.meaning[l])).filter((m) => !m.endsWith('.') || /[!\u2013\u2014;]/.test(m) || m.length > 80);
  expect(odd).toEqual([]);
});

it('never explains a word with itself', () => {
  expect(FEELINGS.filter((f) => plain(f.meaning.en).split(/\W+/).includes(plain(f.name.en))).map((f) => f.id)).toEqual([]);
});

it('has enough words in each family for the wheel to show', () => {
  for (const f of FAMILIES) expect(feelingsIn(f.id).length).toBeGreaterThanOrEqual(FAMILIAR);
  expect(FEELINGS.length).toBeGreaterThanOrEqual(60);
});

it('offers real feelings from more than one family for every sensation', () => {
  expect(Object.keys(SUGGESTIONS).sort()).toEqual(SENSATIONS.map((s) => s.id).sort());
  for (const [id, feelings] of Object.entries(SUGGESTIONS)) {
    expect(feelings.filter((f) => !findFeeling(f))).toEqual([]);
    expect([id, new Set(feelings.map((f) => familyOf(f)?.id)).size > 1]).toEqual([id, true]);
  }
  expect(suggestedFeelings(['fear.worried.tight-chest']).map((f) => f.id)).toEqual(suggestedFeelings(['body.tight-chest']).map((f) => f.id));
  expect(suggestedFeelings([])).toEqual([]);
});

it('counts the same sensation once, however old the check-in is', () => {
  expect(sensationKey('anger.frustrated.clenched-jaw')).toBe('body.tight-jaw');
  expect(sensationKey('fear.worried.clenched-jaw')).toBe('body.tight-jaw');
  expect(sensationKey('body.tight-jaw')).toBe('body.tight-jaw');
  const befores = SENSATIONS.flatMap((s) => s.before ?? []);
  expect(repeated(befores)).toEqual([]);
  const slugs = Object.keys(EARLIER_SIGNALS).map((id) => id.split('.').pop());
  expect(befores.filter((b) => !slugs.includes(b))).toEqual([]);
  // One with no match today still has a name.
  expect(nameOf(sensationKey('sadness.melancholy.slow-heart'), 'en')).toBe('Slow heart');
  expect(findSensation(sensationKey('sadness.melancholy.slow-heart'))).toBeUndefined();
});

it('reads the name of a newer word out of its id', () => {
  expect(nameOf('joy.something-new', 'es')).toBe('something new');
  expect(meaningOf('joy.something-new', 'es')).toBeNull();
  expect(familyOf('joy.something-new')?.id).toBe('joy');
  expect(familyOf('awe.something-new')).toBeNull();
});

describe('search', () => {
  const ids = (q: string, lang: 'en' | 'es' = 'en') => searchWords(q, lang).feelings.map((f) => f.id);
  it('puts names before other words, and other words before meanings', () => {
    expect(ids('lonely')[0]).toBe('sadness.lonely');
    expect(ids('annoyed')[0]).toBe('anger.annoyed');
    expect(ids('butterflies')).toContain('fear.nervous');
    expect(searchWords('butterflies', 'en').sensations[0].id).toBe('body.stomach-flutter');
  });
  it.each([
    ['es', 'ansioso', 'fear.anxious'], ['es', 'miedo', 'fear.scared'], ['es', 'triste', 'sadness.melancholy'], ['es', 'enojada', 'anger.annoyed'],
    ['es', 'culpable', 'shame.guilty'], ['es', 'tranquilo', 'joy.peaceful'], ['es', 'feliz', 'joy.satisfied'], ['es', 'confundida', 'surprise.confused'],
    ['en', 'anxiety', 'fear.anxious'], ['en', 'depressed', 'sadness.melancholy'], ['en', 'surprised', 'surprise.amazed'], ['en', 'happy', 'joy.satisfied'],
  ] as const)('finds a feeling for an everyday word (%s: %s)', (lang, word, id) => expect(ids(word, lang)).toContain(id));

  it('finds the feelings of a family by its name, and not a word that only contains it', () => {
    expect(ids('fear')).toEqual(expect.arrayContaining(['fear.worried', 'fear.scared']));
    expect(ids('anger')).toContain('anger.enraged');
    expect(ids('anger')).not.toContain('fear.scared');
    expect(ids('tranquilo', 'es')).not.toContain('low.restless');
  });

  it.each([
    ['en', 'everything is too much', 'fear.overwhelmed'], ['en', 'I feel stressed', 'fear.anxious'], ['en', 'ashamed of myself', 'disgust.ashamed'],
    ['en', 'feeling nothing', 'low.numb'], ['en', "I can\u2019t sleep", 'low.exhausted'], ['en', 'I am not happy', 'sadness.melancholy'],
    ['es', 'siento que todo es demasiado', 'fear.overwhelmed'], ['es', 'no siento nada', 'low.numb'], ['es', 'no estoy bien', 'sadness.lonely'],
  ] as const)('answers a sentence (%s: %s)', (lang, typed, id) => expect(ids(typed, lang)).toContain(id));

  it('finds a sensation in a sentence, and offers the broad word for a broad one', () => {
    expect(searchWords('my chest feels tight', 'en').sensations[0].id).toBe('body.tight-chest');
    expect(searchWords('I feel like crying', 'en').sensations[0].id).toBe('body.watery-eyes');
    expect(searchWords('sad', 'en').families.map((f) => f.id)).toEqual(['sadness']);
    expect(searchWords('so angry', 'en').families.map((f) => f.id)).toEqual(['anger']);
    expect(searchWords('I am not happy', 'en').families.map((f) => f.id)).toEqual(['sadness']);
  });

  it.each([
    'suicidal', 'I want to die', 'wanna die', 'want to be dead', 'killing myself', 'hurting myself', 'cutting myself', 'harming myself', 'ending my life', 'end it all',
    'take my own life', "I don't want to live", 'I don\u2019t want to be alive', 'better off dead', 'morir', 'hacerme daño', 'no quiero vivir', 'me quiero matar',
    'cortarme', 'acabar con mi vida', 'autolesión', 'quitarme la vida',
  ])('knows words that may mean someone is not safe: %s', (typed) => expect(mayBeUrgent(typed)).toBe(true));

  it.each(['died laughing', 'cut off', 'hurt', 'I live alone', 'end of the day', 'proud of myself', 'cansada de mi vida social'])(
    'leaves everyday words alone: %s', (typed) => expect(mayBeUrgent(typed)).toBe(false));

  it('ignores accents and case, and needs every word', () => {
    expect(ids('PREOCUPACION', 'es')[0]).toBe('fear.worried');
    expect(ids('not enough')).toContain('shame.inadequate');
    expect(ids('not zebra')).toEqual([]);
    expect(ids('  ')).toEqual([]);
  });
});

describe("search in a person's own words", () => {
  const found = (q: string, lang: 'en' | 'es') => {
    const { families, feelings, sensations } = searchWords(q, lang);
    return [...families, ...feelings, ...sensations].map((x) => x.id);
  };
  const familiesOf = (ids: string[]) => ids.filter((id) => !id.startsWith('body.')).map((id) => familyOf(id)?.id);
  const GOOD = ['joy', 'calm', 'connection'];

  // What someone typed, what has to be there, and what must not: a word, or a whole family.
  it.each([
    ['en', 'Everything is getting on my nerves.', ['anger.annoyed', 'fear.overwhelmed'], GOOD],
    ['en', "I don't want to talk to anyone.", ['low.drained', 'fear.overwhelmed', 'anger.annoyed'], GOOD],
    ['en', "I can't stop thinking about tomorrow.", ['fear.worried', 'fear.nervous'], ['joy', 'sadness']],
    ['en', 'I feel like nobody understands me.', ['sadness.lonely', 'anger.frustrated'], ['connection', 'surprise']],
    ['en', "I don't know why I'm upset.", ['anger', 'sadness', 'surprise.confused'], GOOD],
    ['en', 'I feel good but also nervous.', ['joy', 'fear.nervous'], ['sadness', 'shame']],
    ['en', 'I feel like crying.', ['body.watery-eyes', 'sadness', 'fear.overwhelmed'], GOOD],
    ['en', "I'm happy for them but disappointed for myself.", ['joy', 'sadness.disappointed'], ['anger']],
    ['en', 'My stomach feels tight.', ['body.tight-stomach'], ['body.tight-chest', 'body.tight-jaw']],
    ['en', 'I just want to be left alone.', ['low.drained', 'fear.overwhelmed', 'anger.annoyed'], [...GOOD, 'sadness.lonely', 'sadness.rejected']],
    ['es', 'Todo me pone de los nervios.', ['anger.annoyed', 'fear.overwhelmed'], GOOD],
    ['es', 'no quiero hablar con nadie', ['low.drained', 'fear.overwhelmed', 'anger.annoyed'], [...GOOD, 'body.frozen']],
    ['es', 'no puedo dejar de pensar en mañana', ['fear.worried', 'fear.nervous'], ['joy', 'sadness']],
    ['es', 'Siento que nadie me entiende.', ['sadness.lonely', 'anger.frustrated'], ['connection']],
    ['es', 'no se porque estoy molesta', ['anger', 'surprise.confused'], GOOD],
    ['es', 'Me siento bien pero también nervioso.', ['joy', 'fear.nervous'], ['sadness', 'shame']],
    ['es', 'tengo ganas de llorar', ['body.watery-eyes', 'sadness', 'fear.overwhelmed'], GOOD],
    ['es', 'Estoy feliz por ellos pero decepcionada de mí.', ['joy', 'sadness.disappointed'], ['anger']],
    ['es', 'siento el estomago apretado', ['body.tight-stomach'], ['body.tight-chest']],
    ['es', 'Solo quiero que me dejen en paz.', ['low.drained', 'fear.overwhelmed', 'anger.annoyed'], [...GOOD, 'sadness.lonely']],
  ] as const)('offers what may fit and nothing that cannot (%s: %s)', (lang, typed, fits, never) => {
    const ids = found(typed, lang);
    expect(ids).toEqual(expect.arrayContaining([...fits]));
    expect([...ids, ...familiesOf(ids)].filter((id) => (never as readonly (string | undefined)[]).includes(id))).toEqual([]);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    expect(ids.length).toBeLessThanOrEqual(8);
  });

  it.each([['en', 'I am not'], ['es', 'no estoy']] as const)('never answers "not" with the very thing (%s)', (lang, not) => {
    // "Not excited" can well be indifferent, which is filed under calm.
    const good = (id: string) => ['joy', 'calm'].includes(familyOf(id)?.id ?? '') && id !== 'calm.indifferent';
    const wrong = [...FAMILIES, ...FEELINGS]
      .filter((x) => good(x.id))
      .flatMap((x) => [x.name[lang], ...(x.also?.[lang] ?? '').split(', ')])
      .filter((word) => !/[ -]/.test(word) && found(`${not} ${word}`, lang).some(good));
    expect(wrong).toEqual([]);
  });

  it.each([
    ['en', "I'm not sad, I'm angry", 'anger', 'sadness'], ['en', "I'm not really that happy", 'sadness', 'joy'], ['en', 'I should be happy', 'sadness', 'joy'],
    ['en', "I wish I wasn't so sad", 'sadness', 'joy'], ['en', "I've never felt so alone", 'sadness.lonely', 'connection'], ['en', 'I have never been so happy', 'joy', 'sadness'],
    ['en', "I can't stop feeling sad", 'sadness', 'joy'], ['en', "she didn't get me", 'sadness.lonely', 'connection'],
    ['es', 'no estoy nada tranquila', 'low.restless', 'calm'], ['es', 'no me siento feliz', 'sadness', 'joy'], ['es', 'debería estar contenta', 'sadness', 'joy'],
    ['es', 'nunca me había sentido tan sola', 'sadness.lonely', 'connection'], ['es', 'no estoy enojado, estoy triste', 'sadness', 'anger'], ['es', 'no quiero estar sola', 'sadness.lonely', 'connection'],
  ] as const)('knows what a "not" is about (%s: %s)', (lang, typed, fits, never) => {
    const ids = found(typed, lang);
    expect(ids).toContain(fits);
    expect(familiesOf(ids)).not.toContain(never);
  });

  it.each([
    ['en', "I'm tired but happy", 'low', 'joy'], ['en', "I'm proud but scared", 'joy.proud', 'fear.scared'], ['en', 'angry and relieved', 'anger', 'calm.relieved'],
    ['es', 'cansado pero feliz', 'low', 'joy'], ['es', 'estoy orgullosa pero con miedo', 'joy.proud', 'fear.scared'], ['es', 'enojado y aliviado', 'anger', 'calm.relieved'],
  ] as const)('keeps both sides of a mixed sentence (%s: %s)', (lang, typed, one, other) => {
    expect(found(typed, lang)).toEqual(expect.arrayContaining([one, other]));
  });

  it.each([
    ['en', "my hands won't stop shaking", 'body.trembling'], ['en', 'my back hurts', 'body.tense-shoulders'], ['en', "I can't breathe", 'body.shallow-breathing'],
    ['es', 'me duele la cabeza', 'body.furrowed-brow'], ['es', 'tengo un nudo en la garganta', 'body.tight-throat'], ['es', 'me late muy fuerte el corazon', 'body.racing-heart'],
  ] as const)('puts the sensation first, and no feeling in its place (%s: %s)', (lang, typed, id) => {
    expect(found(typed, lang)[0]).toBe(id);
  });

  it.each([
    ['en', 'the table is brown'], ['en', 'I went to the store and bought milk'], ['en', 'I went back to work'], ['en', 'I lost my keys'], ['en', 'the store closed early'],
    ['en', "I'm not tired"], ['en', "I'm not scared anymore"], ['en', 'not'], ['en', 'asdfgh'], ['en', '...'],
    ['es', 'la mesa es café'], ['es', 'fui al super por leche'], ['es', 'la junta es el lunes'], ['es', 'perdí las llaves'], ['es', 'hace calor'],
    ['es', 'no estoy triste'], ['es', 'ya no tengo miedo'], ['es', 'no'],
  ] as const)('returns nothing when nothing fits (%s: %s)', (lang, typed) => expect(found(typed, lang)).toEqual([]));

  it('finds a word while it is being typed, with "bien" for "very" in Spanish', () => {
    expect(found('good but also nerv', 'en')).toContain('fear.nervous');
    expect(found('ansi', 'es')).toContain('fear.anxious');
    expect(familiesOf(found('estoy bien cansada', 'es'))).not.toContain('joy');
    expect(found('so-so', 'en')).toContain('calm.okay');
  });

  it.each(LANGS)('finds the readings of every phrase, each a real word (%s)', (lang) => {
    const known = new Set(ALL.map((x) => x.id));
    for (const [phrases, ids] of PHRASES[lang]) {
      expect(ids.filter((id) => !known.has(id))).toEqual([]);
      expect(phrases.split(', ').filter((p) => !p.trim() || mayBeUrgent(p))).toEqual([]);
      const lost = phrases.split(', ').filter((p) => !ids.every((id) => found(`${p}.`, lang).includes(id)));
      expect(lost).toEqual([]);
    }
  });
});
