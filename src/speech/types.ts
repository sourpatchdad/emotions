export type DictationHandlers = {
  /** Everything heard so far, each time it grows or is corrected. */
  onText: (text: string) => void;
  /** Called once, when it stops for any reason. */
  onEnd: (reason: 'done' | 'denied' | 'failed') => void;
};

export type Dictation = { stop: () => void };
