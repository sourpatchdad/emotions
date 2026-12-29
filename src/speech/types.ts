export type DictationHandlers = {
  /** Everything heard so far, each time it grows or is corrected. */
  onText: (text: string) => void;
  /** Called once, when it stops for any reason. */
  onEnd: (reason: 'done' | 'denied' | 'failed') => void;
};

export type Dictation = { stop: () => void };

/**
 * How speech can become text here. `device`: the app listens and the phone types, with nothing sent
 * anywhere. `keyboard`: the app cannot, but the phone's own keyboard has a microphone. `none`: neither.
 */
export type DictationWay = 'device' | 'keyboard' | 'none';
