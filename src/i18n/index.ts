import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { AppState } from 'react-native';
import en from './locales/en.json';
import es from './locales/es.json';
import {
  deviceLanguage,
  readLanguageChoice,
  resolveLanguage,
  saveLanguageChoice,
  type LanguageChoice,
} from '../settings/language';

export { SUPPORTED_LANGUAGES, deviceLanguage, type Language, type LanguageChoice } from '../settings/language';

// The saved choice is read synchronously, so the first render is already in
// the right language.
let choice: LanguageChoice = readLanguageChoice();
const listeners = new Set<() => void>();

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: resolveLanguage(choice),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function getLanguageChoice(): LanguageChoice {
  return choice;
}

export function subscribeLanguageChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Saves the choice on this phone and switches the app's language. */
export async function setLanguageChoice(next: LanguageChoice): Promise<void> {
  choice = next;
  saveLanguageChoice(next);
  listeners.forEach((l) => l());
  const lang = resolveLanguage(next);
  if (i18n.language !== lang) await i18n.changeLanguage(lang);
}

// When following the phone, pick up a language change made in system
// settings while the app was in the background.
AppState?.addEventListener?.('change', (state) => {
  if (state !== 'active' || choice !== 'device') return;
  const lang = deviceLanguage();
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
});

export default i18n;
