import type { Dictation, DictationHandlers, DictationWay } from './types';

// Speech becomes text in the browser itself or not at all. Most browsers send the voice to a
// server unless `processLocally` is set and a language pack is on the device, so anything
// short of that counts as unavailable.

type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';
type Options = { langs: string[]; processLocally: true };
type Result = { readonly length: number; [i: number]: { [j: number]: { transcript: string } } };

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally: boolean;
  onresult: ((e: { results: Result }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface RecognitionClass {
  new (): Recognition;
  prototype: Recognition;
  available?: (o: Options) => Promise<Availability>;
  install?: (o: Options) => Promise<boolean>;
}

/**
 * Only Chrome itself. Other browsers built on Chromium can expose the same functions with nothing
 * behind them, and there merely asking `available()` kills the whole page.
 */
function isChrome(): boolean {
  const nav = globalThis.navigator as { userAgentData?: { brands?: { brand: string }[] } } | undefined;
  return !!nav?.userAgentData?.brands?.some((b) => b.brand === 'Google Chrome');
}

function recognitionClass(): RecognitionClass | null {
  if (!isChrome()) return null;
  const w = globalThis as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  const found = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return found?.available && 'processLocally' in found.prototype ? found : null;
}

/** A phone or tablet, whose keyboard has its own microphone. */
function touchKeyboard(): boolean {
  return !!globalThis.matchMedia?.('(pointer: coarse)').matches;
}

export async function dictationWay(locale: string): Promise<DictationWay> {
  if (await onDevice(locale)) return 'device';
  return touchKeyboard() ? 'keyboard' : 'computer';
}

async function onDevice(locale: string): Promise<boolean> {
  const SR = recognitionClass();
  if (!SR) return false;
  try {
    const status = await SR.available!({ langs: [locale], processLocally: true });
    return status === 'available' || (status === 'downloadable' && !!SR.install);
  } catch {
    return false;
  }
}

export function startDictation(locale: string, { onText, onEnd }: DictationHandlers): Dictation {
  const SR = recognitionClass();
  let current: Recognition | null = null;
  let over = false;
  const finish = (reason: 'done' | 'denied' | 'failed') => {
    if (over) return;
    over = true;
    current = null;
    onEnd(reason);
  };

  void (async () => {
    try {
      if (!SR) return finish('failed');
      const options: Options = { langs: [locale], processLocally: true };
      if ((await SR.available!(options)) !== 'available') {
        // Brings the language to the device. No voice goes the other way.
        if (!(await SR.install?.(options))) return finish('failed');
      }
      if (over) return;
      const r = new SR();
      r.lang = locale;
      r.continuous = true;
      r.interimResults = true;
      r.processLocally = true;
      r.onresult = (e) => {
        let text = '';
        for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
        onText(text.trim());
      };
      r.onerror = (e) => {
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        finish(e.error === 'not-allowed' ? 'denied' : 'failed');
      };
      r.onend = () => finish('done');
      current = r;
      r.start();
    } catch {
      finish('failed');
    }
  })();

  return {
    stop: () => {
      // The last words can still arrive between stop and the end event.
      if (current) current.stop();
      else finish('done');
    },
  };
}
