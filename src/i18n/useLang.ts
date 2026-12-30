import { useTranslation } from 'react-i18next';
import { localeTag } from './locale';
import type { Language } from './index';

/** The app's language, the tag to format dates and times with, and `t`. */
export function useLang() {
  const { t, i18n } = useTranslation();
  const lang: Language = i18n.language?.startsWith('es') ? 'es' : 'en';
  return { t, lang, locale: localeTag(lang) };
}

/** The first letter as a sentence starts. Spanish writes days and months in lowercase. */
export const upperFirst = (text: string, locale: string): string =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
