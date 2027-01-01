import { FIELDS, TO_START, fileNameOf, heldBack } from '../src/features/sharing/contents';
import { formatText } from '../src/features/sharing/formatCheckIns';
import { EVERYTHING, SAMPLE, SHOWS, broad, checkIn, feels, senses, without, written } from './helpers/shared';
import i18n from '../src/i18n';

// The stand-in phone has the 24-hour clock on. This one leaves it to the region.
jest.mock('expo-localization', () => ({ ...jest.requireActual('expo-localization'), getCalendars: () => [{ uses24hourClock: null }] }));

// Some versions of Intl put a narrow space before AM.
const text = (...args: Parameters<typeof written>) => formatText(written(...args), i18n.t).replace(/\u202f/g, ' ');

beforeEach(() => i18n.changeLanguage('en'));

it('writes each day oldest first, the whole day before the rest of it', () => {
  expect(text(SAMPLE)).toBe(
    [
      'Feelings check-ins', 'March 3, 2026 to March 4, 2026', '',
      'Tuesday, March 3', '',
      'All day', 'Note: Slow day', '',
      '9:05 AM', 'Feelings: Worried, Joy', 'Body: Racing heart', 'Note: Long meeting', 'Who: Sam', 'Where: Office', '',
      'Wednesday, March 4', '',
      '8:00 AM', 'Body: Tight chest',
    ].join('\n'),
  );
});

it('names a single day once, at the top', () => {
  expect(text([SAMPLE[0]]).split('\n').slice(0, 4)).toEqual(['Feelings check-ins', 'Wednesday, March 4, 2026', '', '8:00 AM']);
});

it.each(FIELDS)('leaves %s out when switched off, and only that', (field) => {
  const said = text(SAMPLE, { fields: without(field), summary: true });
  for (const other of FIELDS) {
    if (other === field) expect(said).not.toMatch(SHOWS[other]);
    else expect(said).toMatch(SHOWS[other]);
  }
});

it('leaves the dates out of the name of the file too', () => {
  expect(fileNameOf(written(SAMPLE), i18n.t)).toBe('feelings-check-ins-2026-03-03-2026-03-04');
  expect(fileNameOf(written([SAMPLE[0]]), i18n.t)).toBe('feelings-check-ins-2026-03-04');
  expect(fileNameOf(written(SAMPLE, { fields: without('dates') }), i18n.t)).toBe('feelings-check-ins');
});

it('leaves out a check-in with nothing left to show, and does not count it', () => {
  const contents = written(SAMPLE, { fields: without('notes'), summary: true });
  expect(contents.count).toBe(2);
  expect(contents.days.flatMap((d) => d.checkIns.map((c) => c.id))).toEqual(['full', 'body']);
  expect(contents.summary[0]).toBe('2 check-ins');
  const timesOnly = written(SAMPLE, { fields: { ...without(...FIELDS), dates: true, times: true } });
  expect(timesOnly).toMatchObject({ count: 0, days: [], range: null });
});

it('never ties a sensation to a feeling, even one saved with it', () => {
  const old = checkIn('old', new Date(2026, 2, 3), {
    entries: [
      { coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' },
      { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.racing-heart' },
    ],
  });
  expect(text([old]).split('\n').slice(-2)).toEqual(['Feelings: Excited, Anxious', 'Body: Racing heart']);
});

it('puts the words the person wrote and the summary before the check-ins', () => {
  const list = [...SAMPLE, checkIn('more', new Date(2026, 2, 5), { entries: [feels('fear.worried')] })];
  const contents = { ...written(list, { summary: true }), opening: 'For Tuesday' };
  expect(formatText(contents, i18n.t).split('\n').slice(2, 8)).toEqual([
    '', 'For Tuesday', '', '4 check-ins', 'Feelings recorded most: Worried\u00a0(2), Joy\u00a0(1)', '',
  ]);
  expect(written(list, { summary: true, fields: without('feelings') }).summary).toEqual(['3 check-ins']);
  expect(written(list).summary).toEqual([]);
});

it('says how many feelings a summary leaves out', () => {
  const ids = ['joy.excited', 'joy.proud', 'fear.worried', 'fear.anxious', 'low.numb', 'anger.annoyed', 'calm.okay'];
  const list = ids.map((id, i) => checkIn(id, new Date(2026, 2, 1 + i), { entries: [feels(id)] }));
  expect(written(list, { summary: true }).summary[1]).toMatch(/, and 2 more$/);
});

it('writes a word from a newer version, and text with braces, as they are', () => {
  const said = text([checkIn('a', new Date(2026, 2, 3), { entries: [feels('joy.brand-new'), senses('body.new-one')], what: '{{who}} $t(share.title)' })]);
  expect(said).toContain('Feelings: brand new');
  expect(said).toContain('Body: new one');
  expect(said).toContain('Note: {{who}} $t(share.title)');
});

it('writes in Spanish', async () => {
  await i18n.changeLanguage('es');
  const said = text(SAMPLE, { lang: 'es', locale: 'es-ES', fields: EVERYTHING, summary: true });
  expect(said).toContain('Registros de sentimientos\nDel 3 de marzo de 2026 al 4 de marzo de 2026');
  expect(said).toContain('Martes, 3 de marzo');
  expect(said).toContain('Todo el día\nNota: Slow day');
  expect(said).toContain('Cuerpo: Pecho apretado');
  expect(said).toContain('3 registros');
  expect(said).not.toMatch(/Worried|Note:|Body:|share\./);
});

it('names the year on each day when the check-ins span two', () => {
  const list = [checkIn('a', new Date(2025, 11, 31), { entries: [broad('joy')] }), checkIn('b', new Date(2026, 0, 1), { entries: [broad('joy')] })];
  expect(text(list)).toContain('Wednesday, December 31, 2025');
});

it('starts with no note, person, place or exact time, and names what is held back', () => {
  expect(FIELDS.filter((f) => TO_START[f])).toEqual(['dates', 'feelings', 'sensations']);
  const said = text(SAMPLE, { fields: TO_START });
  for (const f of ['times', 'notes', 'people', 'places'] as const) expect(said).not.toMatch(SHOWS[f]);
  expect(heldBack(SAMPLE, TO_START)).toEqual(['times', 'notes', 'people', 'places']);
  expect(heldBack([checkIn('a', new Date(), { entries: [broad('joy')] })], TO_START)).toEqual(['times']);
  expect(heldBack(SAMPLE, EVERYTHING)).toEqual([]);
});
