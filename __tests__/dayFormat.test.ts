import { dayFormat } from '../src/i18n/dayFormat';

const DAY = new Date(2026, 11, 31, 20, 15);

/** An iPhone that puts the parts of a Spanish date in the order of an English one. */
function asOnThatPhone() {
  const Real = Intl.DateTimeFormat;
  return jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((locale: string, options: Intl.DateTimeFormatOptions) => {
    const parts = (['weekday', 'month', 'day', 'year'] as const).filter((part) => options[part]);
    return { format: (date: Date) => parts.map((part) => new Real(locale, { [part]: options[part] }).format(date)).join(', ') };
  }) as never);
}

afterEach(() => jest.restoreAllMocks());

describe.each(['es-US', 'es-MX', 'es-HN', 'es-ES'])('in %s', (locale) => {
  it.each([
    [{ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }, 'jueves, 31 de diciembre de 2026'],
    [{ weekday: 'long', month: 'long', day: 'numeric' }, 'jueves, 31 de diciembre'],
    [{ weekday: 'short', month: 'short', day: 'numeric' }, 'jue 31 de dic'],
    [{ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }, 'jue, 31 de dic de 2026'],
    [{ month: 'short', day: 'numeric', year: 'numeric' }, '31 dic 2026'],
    [{ month: 'short', day: 'numeric' }, '31 dic'],
    [{ month: 'long', day: 'numeric' }, '31 de diciembre'],
    [{ month: 'long', year: 'numeric' }, 'diciembre de 2026'],
  ] as const)('writes %j as %s, whatever order the phone has', (options, said) => {
    expect(dayFormat(locale, options).format(DAY)).toBe(said);
    asOnThatPhone();
    expect(dayFormat(locale, options).format(DAY)).toBe(said);
  });
});

it('leaves English to the phone', () => {
  const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' } as const;
  expect(dayFormat('en-US', options).format(DAY)).toBe('Thursday, December 31, 2026');
  expect(dayFormat('en-GB', options).format(DAY)).toBe(new Intl.DateTimeFormat('en-GB', options).format(DAY));
});
