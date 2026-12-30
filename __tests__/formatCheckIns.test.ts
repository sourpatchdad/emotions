import type { CheckIn } from '../src/storage/types';
import { formatCheckInsForShare, type ShareLang } from '../src/features/sharing/formatCheckIns';

const strings: Record<string, string> = {
  'share.heading': 'Feelings check-ins, {{range}}',
  'share.with': 'With: {{who}}',
  'share.what': 'What happened: {{what}}',
  'share.where': 'Where: {{where}}',
  'share.none': 'No check-ins in this period.',
};

const t = (key: string, vars: Record<string, unknown> = {}) =>
  (strings[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(vars[name]));

const labels: Record<string, { en: string; es: string }> = {
  joy: { en: 'Joy', es: 'Alegría' },
  'joy.excited': { en: 'Excited', es: 'Entusiasmo' },
  'joy.excited.racing-heart': { en: 'Racing heart', es: 'Corazón acelerado' },
  fear: { en: 'Fear', es: 'Miedo' },
  'fear.anxious': { en: 'Anxious', es: 'Ansiedad' },
  'fear.anxious.tight-chest': { en: 'Tight chest', es: 'Pecho apretado' },
};
const labelFor = (id: string, lang: ShareLang) => labels[id]?.[lang] ?? id;

const joy = { coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' };
const fear = { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.tight-chest' };

const checkIn = (id: string, createdAt: string, extra: Partial<CheckIn> = {}): CheckIn => ({
  id,
  createdAt,
  direction: 'inside-out',
  entries: [joy],
  who: null,
  what: null,
  where: null,
  ...extra,
});

const base = { t, labelFor, timeZone: 'UTC' };

describe('formatCheckInsForShare', () => {
  it('writes the heading and the empty message for no check-ins', () => {
    expect(
      formatCheckInsForShare([], { ...base, rangeLabel: 'March 3', lang: 'en', locale: 'en-US' }),
    ).toBe('Feelings check-ins, March 3\n\nNo check-ins in this period.');
  });

  it('lists one day oldest first with times, entries and context', () => {
    const text = formatCheckInsForShare(
      [
        checkIn('b', '2026-03-03T18:30:00.000Z', { entries: [fear, joy], who: 'Sam', where: 'Home' }),
        checkIn('a', '2026-03-03T09:05:00.000Z', { what: 'Long meeting' }),
      ],
      { ...base, rangeLabel: 'March 3', lang: 'en', locale: 'en-US' },
    );
    expect(text.replace(/\u202f/g, ' ')).toBe(
      [
        'Feelings check-ins, March 3',
        '',
        '9:05 AM',
        'Joy · Excited · Racing heart',
        'What happened: Long meeting',
        '',
        '6:30 PM',
        'Fear · Anxious · Tight chest',
        'Joy · Excited · Racing heart',
        'With: Sam',
        'Where: Home',
      ].join('\n'),
    );
  });

  it('adds a day line when check-ins span several days, using labels in the chosen language', () => {
    const text = formatCheckInsForShare(
      [checkIn('b', '2026-03-04T08:00:00.000Z'), checkIn('a', '2026-03-03T21:15:00.000Z')],
      { ...base, rangeLabel: '2 al 8 de marzo', lang: 'es', locale: 'es-ES' },
    );
    const lines = text.split('\n');
    expect(lines[0]).toBe('Feelings check-ins, 2 al 8 de marzo');
    expect(lines[2]).toMatch(/^Martes, 3 de marzo$/);
    expect(lines[4]).toMatch(/^21:15$/);
    expect(lines[5]).toBe('Alegría · Entusiasmo · Corazón acelerado');
    expect(lines[7]).toMatch(/^Miércoles, 4 de marzo$/);
    expect(lines[9]).toMatch(/^8:00$/);
  });

  it('contains no dashes', () => {
    const text = formatCheckInsForShare(
      [checkIn('a', '2026-03-03T09:05:00.000Z'), checkIn('b', '2026-03-05T09:05:00.000Z')],
      { ...base, rangeLabel: 'this week', lang: 'en', locale: 'en-US' },
    );
    expect(text.replace('check-ins', '')).not.toMatch(/[-\u2013\u2014]/);
  });
});
