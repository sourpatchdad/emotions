type Options = Pick<Intl.DateTimeFormatOptions, 'weekday' | 'month' | 'day' | 'year'>;
type Format = { format: (date: Date) => string };

/**
 * Writes a day, or a month with its year. Use it for every date that has more than one part.
 * Some iPhones write a Spanish date in the order of an English one: "jueves, diciembre 31, 2026". So in Spanish only the
 * words come from the phone, and the order is ours: "jueves, 31 de diciembre de 2026".
 */
export function dayFormat(locale: string, { weekday, month, day, year }: Options): Format {
  if (!locale.startsWith('es') || month === 'numeric' || month === '2-digit') return new Intl.DateTimeFormat(locale, { weekday, month, day, year });
  const part = (options: Options) => {
    const fmt = new Intl.DateTimeFormat(locale, options);
    return (date: Date) => fmt.format(date).replace(/\.$/, '');
  };
  const weekdayOf = weekday && part({ weekday });
  const monthOf = month && part({ month });
  const yearOf = year && part({ year });
  return {
    format: (date) => {
      const number = day && String(date.getDate());
      // A short date without its weekday is only the three parts: "31 dic 2026".
      const between = month === 'short' && !weekday && day ? ' ' : ' de ';
      const rest = [number, monthOf?.(date), yearOf?.(date)].filter(Boolean).join(between);
      // "jue 31 de dic" has no comma, as on phones set to Mexico.
      const comma = weekday === 'short' && !year ? ' ' : ', ';
      return [weekdayOf?.(date), rest].filter(Boolean).join(comma);
    },
  };
}
