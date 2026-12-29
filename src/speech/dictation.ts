import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import type { Dictation, DictationHandlers, DictationWay } from './types';

// The phone turns speech into text itself. `requiresOnDeviceRecognition` is always on, and where
// a phone cannot do it that way the app does not listen at all: the voice is never sent anywhere.

type Speech = typeof ExpoSpeechRecognitionModule;

// The package's own entry throws where the native part is missing, such as Expo Go.
const speech = requireOptionalNativeModule<Speech>('ExpoSpeechRecognition');

/** Android before 13 can quietly fall back to a recognizer that uses the network. */
const ANDROID_ON_DEVICE = 33;

const sameTag = (a: string, b: string) => a.replace('_', '-').toLowerCase() === b.replace('_', '-').toLowerCase();

/** The phone's name for the language: the exact region when it has it, else a near one. */
async function spokenLocale(locale: string): Promise<string | null> {
  if (!speech?.supportsOnDeviceRecognition()) return null;
  const { installedLocales } = await speech.getSupportedLocales({});
  const language = locale.split('-')[0];
  for (const tag of [locale, `${language}-US`, `${language}-MX`]) {
    const found = installedLocales.find((x) => sameTag(x, tag));
    if (found) return found;
  }
  return installedLocales.find((x) => x.replace('_', '-').startsWith(`${language}-`)) ?? null;
}

export async function dictationWay(locale: string): Promise<DictationWay> {
  if (Platform.OS === 'android' && Number(Platform.Version) < ANDROID_ON_DEVICE) return 'keyboard';
  try {
    return (await spokenLocale(locale)) ? 'device' : 'keyboard';
  } catch {
    return 'keyboard';
  }
}

export function startDictation(locale: string, { onText, onEnd }: DictationHandlers): Dictation {
  let over = false;
  let started = false;
  let said = '';
  const subscriptions: { remove(): void }[] = [];
  const finish = (reason: 'done' | 'denied' | 'failed') => {
    if (over) return;
    over = true;
    subscriptions.forEach((s) => s.remove());
    onEnd(reason);
  };

  void (async () => {
    try {
      const lang = await spokenLocale(locale);
      if (!speech || !lang) return finish('failed');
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
          if (error === 'no-speech' || error === 'speech-timeout' || error === 'aborted') return;
          // The microphone was allowed above, so a refusal here is about the language.
          finish('failed');
        }),
        speech.addListener('end', () => finish('done')),
      );
      speech.start({
        lang,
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
