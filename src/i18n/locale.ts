import { getCalendars, getLocales } from 'expo-localization';
import { Platform } from 'react-native';

/**
 * The tag to format dates and times with for an app language. When the phone
 * speaks that language, its region decides (es-US and es-MX write 2:00 p. m.,
 * es-ES writes 14:00); otherwise a sensible default for the language.
 */
export function localeTag(lang: 'en' | 'es'): string {
  const phone = getLocales()[0];
  if (phone?.languageCode === lang && phone.languageTag) return phone.languageTag;
  if (lang === 'es') return phone?.regionCode ? `es-${phone.regionCode}` : 'es-US';
  return phone?.regionCode ? `en-${phone.regionCode}` : 'en-US';
}

/** How a time is written. A phone has a switch for the 24-hour clock, which counts for more than what its region does. */
export function timeFormat(locale: string): Intl.DateTimeFormat {
  const all24 = Platform.OS === 'web' ? null : (getCalendars()[0]?.uses24hourClock ?? null);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', ...(all24 === null ? {} : { hourCycle: all24 ? 'h23' : 'h12' }) });
}
