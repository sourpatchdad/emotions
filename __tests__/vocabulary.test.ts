import { AREAS, FAMILIAR, FAMILIES, FEELINGS, SENSATIONS, familyOf, feelingsIn, findFeeling, mayBeUrgent, findSensation, meaningOf, nameOf, plain, searchWords, sensationKey, suggestedFeelings } from '../src/domain/vocabulary';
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
