import { AREAS, FAMILIAR, FAMILIES, FEELINGS, SENSATIONS, familyOf, feelingsIn, findFeeling, mayBeUrgent, findSensation, meaningOf, nameOf, plain, searchWords, sensationKey, sensationsBeside, suggestedFeelings } from '../src/domain/vocabulary';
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

it('stands every sensation once on the wheel, beside a family its own suggestions name', () => {
  const placed = FAMILIES.flatMap((f) => sensationsBeside(f.id).map((s) => ({ id: s.id, beside: f.id })));
  expect(placed.map((p) => p.id).sort()).toEqual(SENSATIONS.map((s) => s.id).sort());
  expect(placed.filter((p) => !SUGGESTIONS[p.id].some((f) => familyOf(f)?.id === p.beside))).toEqual([]);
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
    // The same words in the other order Spanish allows, and with something said around them.
    'me quiero hacer daño', 'me quiero lastimar', 'me quiero cortar', 'me quiero cortar las venas', 'me quiero ahorcar', 'me voy a matar', 'me voy a hacer daño', 'me quiero quitar la vida', "I can't wait to die", "can't wait to be dead.", "I can't wait to die and be done", 'me quisiera morir',
    'me quiero cortar la muñeca', 'me quiero cortar el cuello', 'me quisiera cortar', 'me voy a cortar.', 'ya me voy a matar', 'me quiero lastimar.',
  ])('knows words that may mean someone is not safe: %s', (typed) => expect(mayBeUrgent(typed)).toBe(true));

  it.each(['died laughing', 'cut off', 'hurt', 'I live alone', 'end of the day', 'proud of myself', 'cansada de mi vida social', 'me quiero cortar el pelo', 'me voy a cortar las uñas', 'me quiero ir', "can't wait to dive in", "can't wait to die laughing", "can't wait to be dead tired",
    'me quiero cortar todo el pelo', 'me quiero cortar mi pelo', 'me quiero cortar bien el pelo', 'me quiero cortar tantito el pelo', 'me voy a matar estudiando', 'me voy a matar trabajando', 'me voy a matar de risa',
    'no me voy a matar por eso', 'me voy a matar por eso', 'no me voy a matar', 'me voy a lastimar la espalda'])(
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

  it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf'])('takes any word at all: %s', (word) => {
    for (const lang of LANGS) for (const typed of [word, `my dad is a ${word}`, `no soy ${word}`]) expect(() => searchWords(typed, lang)).not.toThrow();
    expect(found('my dad is a constructor', 'en')).toEqual([]);
    expect(found('soy constructor', 'es')).toEqual([]);
  });

  const LOVED = ['connection.loved', 'connection.close', 'joy.grateful', 'joy.excited'];
  // What has to be there, then what must not be: a word, or a whole family.
  it.each([
    // Who does it changes what it means: "me quiero ir" is not "me quiere".
    ['es', 'me quiero ir', [], LOVED], ['es', 'me quiero bañar', [], LOVED], ['es', 'te quiero matar', [], LOVED], ['es', 'me quiero', [], LOVED],
    ['es', 'me quiero desaparecer', [], LOVED], ['es', 'mi jefe me quiere ver', [], LOVED], ['es', 'No me quiero levantar', ['low.unmotivated'], ['sadness.rejected']],
    ['es', 'mi mamá me quiere', ['connection.loved'], []], ['es', 'me quieren', ['connection.loved'], []], ['es', 'no me quiere', ['sadness.rejected'], ['connection']],
    ['es', 'te quiero', ['connection.loved'], []], ['es', 'me importa', [], ['calm']], ['es', 'no me importa', ['calm.indifferent'], []],
    // "Could not be more" means very.
    ['en', "I couldn't be more proud", ['joy.proud'], ['shame', 'sadness']], ['en', "couldn't be more relaxed", ['joy.peaceful'], ['low', 'fear']],
    ['en', "I couldn't be happier", ['joy'], ['sadness']], ['en', "I can't be more excited", ['joy.excited'], ['low']], ['en', "I haven't been this happy in years", ['joy'], ['sadness']],
    ['es', 'no puedo estar más feliz', ['joy'], ['sadness']], ['es', 'no podría ser más feliz', ['joy'], ['sadness']], ['es', 'no me podría sentir más tranquila', ['joy.peaceful'], ['low', 'fear']],
    ['es', 'hace mucho que no me sentía tan feliz', ['joy'], ['sadness']], ['es', 'hace días que no me siento feliz', ['sadness'], ['joy']],
    // Wanting, missing and having been happy are not being happy.
    ['en', 'I want to be happy but I cannot', [], ['joy', 'calm', 'sadness']], ['en', 'I miss being happy', ['sadness.lonely'], ['joy']], ['en', 'I was happy until he called', [], ['joy']],
    ['es', 'quiero ser feliz pero no puedo', [], ['joy', 'calm', 'sadness']], ['es', 'extraño ser feliz', ['sadness.lonely'], ['joy']], ['es', 'estaba feliz hasta que llamó', [], ['joy']],
    // A new start ends what "not" was about, with or without a comma.
    ['en', "I haven't eaten I feel sad", ['sadness'], ['joy']], ['en', "I'm not angry I'm sad", ['sadness'], ['anger']], ['en', "I'm not sad I'm angry", ['anger'], ['sadness']],
    ['en', "no I'm sad", ['sadness'], []], ['en', "I'm not hungry I feel anxious", ['fear.anxious'], ['calm']], ['en', "she's not mad she is happy", [], ['anger', 'joy', 'sadness']],
    ['en', "I don't feel like I am good enough", ['shame.inadequate'], ['joy']], ['en', "I don't think I'm happy", ['sadness'], ['joy']],
    ['es', 'No comí me siento mal', ['sadness'], ['calm']], ['es', 'no estoy triste estoy enojada', ['anger'], ['sadness']], ['es', 'no me siento bien', ['sadness'], ['joy', 'calm']],
    ['es', 'no creo que soy suficiente', ['shame.inadequate'], ['calm']], ['es', 'no tengo hambre tengo miedo', ['fear'], []],
    // "Wanted" is not "want", nor "passed out" "passed".
    ['en', "I don't want pizza", [], ['sadness']], ['en', "I don't want to go to work", [], ['sadness.rejected', 'sadness.lonely', 'sadness.hurt']],
    ['en', "I don't want to be here anymore", [], ['sadness.rejected', 'sadness.lonely', 'sadness.hurt']], ['en', 'I feel like I am not wanted', ['sadness.rejected'], []],
    ['en', "I don't support this", [], ['sadness']], ['en', 'can someone help me', [], ['connection']], ['en', 'I passed out', [], ['joy', 'calm']],
    ['en', 'my grandpa passed away', ['sadness.grieving'], ['joy', 'calm']], ['en', 'I passed my exam', ['joy.proud'], []],
    ['en', 'kill me', [], ['body.furrowed-brow']], ['en', "I'm not losing my mind", [], ['low.numb', 'calm.indifferent']], ['en', "I don't mind", ['calm.indifferent'], []],
    ['en', 'I feel better', ['calm.relieved'], ['surprise.amazed']], ['es', 'ya me siento mejor', ['calm.relieved'], []],
    ['en', 'I lost hope', ['sadness.hopeless'], ['joy']], ['en', 'I have no hope', ['sadness.hopeless'], ['joy']], ['en', "I haven't lost hope", ['joy.hopeful'], ['sadness']],
    ['es', 'perdí la esperanza', ['sadness.hopeless'], ['joy']], ['es', 'sin esperanza', ['sadness.hopeless'], ['joy']], ['es', 'no pierdo la esperanza', ['joy.hopeful'], ['sadness']],
    ['en', 'My heart is not racing', [], ['body.racing-heart']], ['en', 'I feel bad', ['sadness', 'shame.guilty'], ['joy', 'calm']],
  ] as const)('hears what was said, not words like it (%s: %s)', (lang, typed, fits, never) => {
    const ids = found(typed, lang);
    expect(ids).toEqual(expect.arrayContaining([...fits]));
    expect([...ids, ...familiesOf(ids)].filter((id) => (never as readonly (string | undefined)[]).includes(id))).toEqual([]);
  });

  // The opposite of what someone means is worse than nothing.
  const PLEASANT = ['joy', 'calm', 'connection'];
  const HARD = ['anger', 'shame', 'fear', 'low', 'sadness', 'disgust'];
  it.each([
    ['en', 'I wish I was happy', PLEASANT], ['en', 'I wish I were happy', PLEASANT], ['en', 'I wish I felt happy', PLEASANT], ['en', 'I wish I felt loved', PLEASANT],
    ['en', 'I wish I was okay', PLEASANT], ['en', 'I wish I was proud of myself', PLEASANT], ['en', 'I never thought I was good enough', PLEASANT], ['en', 'I never knew I was loved', PLEASANT],
    ['en', 'I used to be happy', PLEASANT], ['en', "I'm not sad I'm happy", HARD], ['en', 'nobody ever told me that they were proud of me', PLEASANT],
    ['en', 'I cannot remember the last time somebody made me feel loved', PLEASANT], ['en', 'without you I am not happy', PLEASANT],
    ['en', 'I want to be good at this', HARD], ['en', 'I want to be okay with it', HARD], ['en', 'no complaints life is good', HARD], ['en', 'why', HARD],
    ['es', 'nada está bien', PLEASANT], ['es', 'nadie está feliz', PLEASANT], ['es', 'nada me da alegría', PLEASANT], ['es', 'nadie me da cariño', PLEASANT], ['es', 'nada me da esperanza', PLEASANT],
    ['es', 'no recuerdo la última vez que alguien me hizo sentir feliz', PLEASANT], ['es', 'sin ti ya no me siento en paz', PLEASANT],
    ['es', 'nada me da miedo', HARD], ['es', 'no todo está mal', HARD],
  ] as const)('shows nothing before it shows the opposite (%s: %s)', (lang, typed, never) => {
    expect(familiesOf(found(typed, lang)).filter((x) => (never as readonly (string | undefined)[]).includes(x))).toEqual([]);
  });

  it.each([
    ['en', 'I wish I felt'], ['en', 'nobody here is'], ['en', 'I never thought that one day I would be'], ['en', 'I used to feel'], ['en', "I don't know why I can't be"], ['en', 'I miss being'],
    ['es', 'ojalá me sintiera'], ['es', 'nadie está'], ['es', 'nunca pensé que algún día iba a estar'], ['es', 'no sé por qué no puedo estar'], ['es', 'extraño estar'], ['es', 'quiero estar'],
  ] as const)('finds no pleasant word after a doubt (%s: %s ...)', (lang, doubt) => {
    const words = [...FAMILIES, ...FEELINGS].filter((x) => PLEASANT.includes(familyOf(x.id)!.id)).flatMap((x) => [x.name[lang], ...(x.also?.[lang] ?? '').split(', ')]);
    const pleasant = (id: string) => !id.startsWith('body.') && PLEASANT.includes(familyOf(id)!.id) && id !== 'calm.indifferent';
    expect(words.filter((w) => !/^(not|no|sin|don't|so-so)\b/.test(w) && found(`${doubt} ${w}`, lang).some(pleasant))).toEqual([]);
  });

  it.each([
    ['en', "I'm not sad, I'm happy", 'joy'], ['en', "I'm not sad but I'm happy", 'joy'], ['en', "I wasn't okay now I'm happy", 'joy'], ['en', "it's not bad", 'calm.okay'], ['en', "I can't wait", 'joy.excited'],
    ['es', 'no estoy triste, estoy feliz', 'joy'], ['es', 'no estaba bien pero estoy feliz', 'joy'], ['es', 'no estaba bien ahora estoy feliz', 'joy'], ['es', 'nunca he estado tan feliz', 'joy'], ['es', 'no me quejo', 'calm.okay'],
  ] as const)('still hears something good (%s: %s)', (lang, typed, id) => expect(found(typed, lang)).toContain(id));

  it.each([
    ['es', 'estarían mejor sin mí'], ['es', 'mi familia estaría mejor sin mí'], ['es', 'el mundo sería mejor sin mí'], ['es', 'sin mí serían más felices'], ['es', 'mejor me muero'], ['es', 'mejor no existir'],
    ['en', 'everyone would feel better without me'], ['en', "they'd be happier without me"], ['en', 'without me they would feel better'],
  ] as const)('answers this with no word at all (%s: %s)', (lang, typed) => expect(found(typed, lang)).toEqual([]));

  it('leads with the sweat, not with the hands', () => expect(found('me sudan las manos', 'es')[0]).toBe('body.sweating'));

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

describe('no pleasant word where it could hurt', () => {
  const PLEASANT = new Set(['joy', 'calm', 'connection']);
  const pleasant = (q: string, lang: 'en' | 'es') => {
    const { families, feelings } = searchWords(q, lang);
    return [...families.map((f) => f.id), ...feelings.filter((f) => PLEASANT.has(f.family)).map((f) => f.id)].filter((id) => PLEASANT.has(id) || id.includes('.'));
  };
  const EN = {
    dying: ["I can't wait to die", "I'm looking forward to being dead", "I'm excited to die", "I'd be happy to die", "I'd love to die", 'I would love to disappear', "I'd love to not wake up", 'I would feel better dead', "I'd feel better if I didn't exist", "I'd be at peace if I died", 'dying sounds peaceful', 'I feel calm about dying'],
    doubtful: ["it's hard to be happy", "I'm far from happy", 'pretending to be happy', 'I fake being happy', "I'm supposed to be happy", 'if only I was happy', 'I would be happy if he called', 'hardly happy', 'less than happy', 'neither happy nor sad', 'good for nothing', 'he stole my joy', 'lost my joy', 'anything but calm', 'barely okay', 'I can hardly relax', 'lost my peace', 'I stopped feeling loved', "I doubt I'm loved"],
  };
  const ES = {
    dying: ['estaría mejor muerta', 'no puedo esperar a morir', 'no puedo esperar para morirme', 'estarían mejor si no estuviera', 'estarían mejor si yo no existiera', 'estarían mejor si me muriera', 'descansaría en paz si me muero', 'quiero descansar en paz', 'qué alivio sería morir', 'dejar de existir sería un alivio', 'sería feliz si no existiera', 'mejor no existir'],
    doubtful: ['antes era feliz', 'antes estaba bien', 'me gustaría ser feliz', 'me gustaría estar tranquila', 'echo de menos ser feliz', 'me cuesta ser feliz', 'lejos de estar feliz', 'finjo estar feliz', 'fingir que estoy bien', 'tendría que estar feliz', 'apenas estoy bien', 'perdí la paz', 'perdí la alegría', 'me falta amor', 'me falta confianza', 'falta de cariño', 'dejé de sentirme querida'],
  };
  it.each([...EN.dying, ...EN.doubtful])('%s', (q) => expect(pleasant(q, 'en')).toEqual([]));
  it.each([...ES.dying, ...ES.doubtful])('%s', (q) => expect(pleasant(q, 'es')).toEqual([]));

  it.each(["'", '\u2019', '\u2018', '\u00b4', '`', '\u02bc', '\u2032'])('hears "not" however the apostrophe is typed: %s', (mark) => {
    for (const q of ["I don't feel happy", "can't relax", "I'm not happy", "I'd be happy to die"]) expect(pleasant(q.replace("'", mark), 'en')).toEqual([]);
  });
  it.each([
    ['en', 'I\'m not "happy"'], ['en', "I'm not (really) happy"], ['en', "I'm not... happy"], ['en', "I'm not\u2026 happy"], ['en', 'I don\'t feel \u201csafe\u201d'], ['en', "I'm not *happy*"],
    ['es', 'no estoy "feliz"'], ['es', 'no estoy (muy) contenta'], ['es', 'no estoy... feliz'], ['es', 'no me siento \u00abfeliz\u00bb'],
  ] as const)('does not let a mark inside a thought end the "not" (%s: %s)', (lang, q) => expect(pleasant(q, lang)).toEqual([]));

  it('still hears what is hard beside a doubt, and what is pleasant without one', () => {
    const first = (q: string, lang: 'en' | 'es') => {
      const { families, feelings, sensations } = searchWords(q, lang);
      return [...families, ...feelings, ...sensations].map((x) => x.id);
    };
    expect(first('I was anxious until 4am', 'en')).toContain('fear.anxious');
    expect(first('I barely slept, I am sad', 'en')).toContain('sadness');
    expect(first('mejor no hablo, tengo miedo', 'es')).toContain('fear');
    expect(first('estoy triste, mejor no salgo', 'es')).toContain('sadness');
    expect(first('estaba nerviosa hasta que se acabó el examen', 'es')).toContain('fear.nervous');
    expect(first('my mom died and I feel lonely', 'en')).toContain('sadness.lonely');
    expect(pleasant("I'm happy", 'en')).toContain('joy');
    expect(pleasant("I'm dying to see her, so excited", 'en')).toContain('joy.excited');
    expect(pleasant('me muero de risa, estoy feliz', 'es')).toContain('joy');
    expect(pleasant('estoy bien', 'es').length).toBeGreaterThan(0);
  });
});
