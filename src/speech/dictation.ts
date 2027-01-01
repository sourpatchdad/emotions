import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import type { Dictation, DictationHandlers, DictationWay, Ending } from './types';

// The phone turns speech into text itself. `requiresOnDeviceRecognition` is always on, and where
// a phone cannot do it that way the app does not listen at all: the voice is never sent anywhere.

type Speech = typeof ExpoSpeechRecognitionModule;

// The package's own entry throws where the native part is missing, such as Expo Go.
const speech = requireOptionalNativeModule<Speech>('ExpoSpeechRecognition');

/** Android before 13 can quietly fall back to a recognizer that uses the network. */
const ANDROID_ON_DEVICE = 33;

/** Android 14 can tell which language is being spoken and change to it. */
const ANDROID_LANGUAGE_SWITCH = 34;

const sameTag = (a: string, b: string) => a.replace('_', '-').toLowerCase() === b.replace('_', '-').toLowerCase();

/** The phone's name for the language: the exact region when it has it, else a near one. */
function nearest(locale: string, installed: string[]): string | null {
  const language = locale.split('-')[0];
  for (const tag of [locale, `${language}-US`, `${language}-MX`]) {
    const found = installed.find((x) => sameTag(x, tag));
    if (found) return found;
  }
  return installed.find((x) => x.replace('_', '-').startsWith(`${language}-`)) ?? null;
}

/** The app's language first, then the other one the app speaks when the phone has it too. */
type Spoken = { lang: string; other: string | null };

// Kept from when the button appeared, so a tap starts listening without asking the phone again.
const known = new Map<string, Spoken>();

async function findSpoken(locale: string): Promise<Spoken | null> {
  known.delete(locale);
  if (!speech?.supportsOnDeviceRecognition()) return null;
  const { installedLocales } = await speech.getSupportedLocales({});
  const lang = nearest(locale, installedLocales);
  if (!lang) return null;
  const region = locale.split('-').slice(1).join('-') || 'US';
  const other = nearest(`${locale.startsWith('es') ? 'en' : 'es'}-${region}`, installedLocales);
  const spoken = { lang, other };
  known.set(locale, spoken);
  return spoken;
}

/** Listens for both languages and changes at the first sign of the other. iOS hears only one at a time. */
function eitherLanguage({ lang, other }: Spoken) {
  if (!other || Platform.OS !== 'android' || Number(Platform.Version) < ANDROID_LANGUAGE_SWITCH) return {};
  return {
    androidIntentOptions: {
      EXTRA_ENABLE_LANGUAGE_DETECTION: true,
      EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES: [lang, other],
      EXTRA_ENABLE_LANGUAGE_SWITCH: 'quick_response' as const,
      EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES: [lang, other],
    },
  };
}

/** It ended, and nothing went wrong: no one spoke, or a call came in. What was said until then stays. */
const QUIET: readonly string[] = ['no-speech', 'speech-timeout', 'aborted', 'interrupted'];
const NOT_HERE: readonly string[] = ['not-allowed', 'service-not-allowed', 'language-not-supported'];

/** Music that stopped while the app listened goes on. */
function letOthersPlay() {
  if (Platform.OS !== 'ios') return;
  try {
    speech?.setAudioSessionActiveIOS(false, { notifyOthersOnDeactivation: true });
  } catch {
    // Something else has the sound by now.
  }
}

export async function dictationWay(locale: string): Promise<DictationWay> {
  if (Platform.OS === 'android' && Number(Platform.Version) < ANDROID_ON_DEVICE) return 'keyboard';
  try {
    return (await findSpoken(locale)) ? 'device' : 'keyboard';
  } catch {
    return 'keyboard';
  }
}

export function startDictation(locale: string, { onText, onEnd }: DictationHandlers): Dictation {
  let over = false;
  let started = false;
  let said = '';
  const subscriptions: { remove(): void }[] = [];
  const finish = (reason: Ending) => {
    if (over) return;
    over = true;
    subscriptions.forEach((s) => s.remove());
    if (started) letOthersPlay();
    onEnd(reason);
  };

  void (async () => {
    try {
      const spoken = known.get(locale) ?? (await findSpoken(locale));
      if (!speech || !spoken) return finish('failed');
      const { granted } = await speech.requestMicrophonePermissionsAsync();
      if (!granted) return finish('denied');
      if (over) return;
      subscriptions.push(
        speech.addListener('result', ({ results, isFinal }) => {
          const heard = results[0]?.transcript.trim();
          if (!heard) return;
          // A pause closes one stretch of speech; the next one starts from nothing.
          const all = said ? `${said} ${heard}` : heard;
          if (isFinal) said = all;
          onText(all);
        }),
        speech.addListener('error', ({ error }) => {
          if (QUIET.includes(error)) return;
          // The microphone was allowed above, so a refusal here is about the language.
          // An iPhone answers for its own language only, and tells about another one as it starts.
          finish(Platform.OS === 'ios' && !said && NOT_HERE.includes(error) ? 'cannot' : 'failed');
        }),
        speech.addListener('end', () => finish('done')),
      );
      speech.start({
        lang: spoken.lang,
        ...eitherLanguage(spoken),
        interimResults: true,
        continuous: true,
        maxAlternatives: 1,
        addsPunctuation: true,
        requiresOnDeviceRecognition: true,
        iosTaskHint: 'dictation',
      });
      started = true;
    } catch {
      finish('failed');
    }
  })();

  return {
    stop: () => {
      // The last words can still arrive between stop and the end event.
      if (started) speech?.stop();
      else finish('done');
    },
  };
}
