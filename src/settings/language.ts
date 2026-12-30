import { getLocales } from 'expo-localization';
import { readSetting, writeSetting } from './store';

export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** What the person picked: a language, or whatever the device uses. */
export const LANGUAGE_CHOICES = ['device', 'en', 'es'] as const;
export type LanguageChoice = (typeof LANGUAGE_CHOICES)[number];

export const LANGUAGE_KEY = 'settings.language';

export function deviceLanguage(): Language {
  let code = 'en';
  try {
    code = getLocales()[0]?.languageCode ?? 'en';
  } catch {
    // Keep English if the platform cannot report its locales.
  }
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code) ? (code as Language) : 'en';
}

export function readLanguageChoice(): LanguageChoice {
  const saved = readSetting(LANGUAGE_KEY);
  return (LANGUAGE_CHOICES as readonly (string | null)[]).includes(saved) ? (saved as LanguageChoice) : 'device';
}

export function saveLanguageChoice(choice: LanguageChoice): boolean {
  return writeSetting(LANGUAGE_KEY, choice);
}

export function resolveLanguage(choice: LanguageChoice): Language {
  return choice === 'device' ? deviceLanguage() : choice;
}
