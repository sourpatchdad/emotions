import type { Dictation, DictationHandlers } from './types';

// Phone builds need a native module to turn speech into text on the device. Until one is
// added, the button stays away and the keyboard's own microphone does the job.

export async function dictationReady(_locale: string): Promise<boolean> {
  return false;
}

export function startDictation(_locale: string, handlers: DictationHandlers): Dictation {
  handlers.onEnd('failed');
  return { stop: () => {} };
}
