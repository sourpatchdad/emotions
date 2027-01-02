import { getLocales } from 'expo-localization';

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
