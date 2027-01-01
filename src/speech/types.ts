export type Ending = 'done' | 'denied' | 'failed' | 'cannot';

export type DictationHandlers = {
  /** Everything heard so far, each time it grows or is corrected. */
  onText: (text: string) => void;
  /** Called once, when it stops for any reason. `cannot`: the phone does not do this by itself in this language. */
  onEnd: (reason: Ending) => void;
};

export type Dictation = { stop: () => void };

/**
 * How speech can become text here. `device`: the app listens and the phone types, with nothing sent
 * anywhere. `keyboard`: the app cannot, but the phone's own keyboard has a microphone. `computer`: the app
 * cannot, but the computer can type what is said into any field.
 */
export type DictationWay = 'device' | 'keyboard' | 'computer';
