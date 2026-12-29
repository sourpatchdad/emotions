import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { dictationReady, startDictation } from '../src/speech/dictation.web';
import i18n from '../src/i18n';

jest.mock('../src/speech/dictation', () => jest.requireActual('../src/speech/dictation.web'));
import { DictateButton } from '../src/components/checkin/DictateButton';

type Fake = { processLocally: boolean; lang: string; onresult: Function; onend: Function; onerror: Function; start: jest.Mock; stop: jest.Mock };
let made: Fake[] = [];
const g = globalThis as { SpeechRecognition?: unknown };

function brand(name: string) {
  Object.defineProperty(globalThis.navigator, 'userAgentData', { value: { brands: [{ brand: name }] }, configurable: true });
}

function browser(status: string, local = true) {
  class SR {
    start = jest.fn();
    stop = jest.fn();
    constructor() { made.push(this as unknown as Fake); }
    static available = jest.fn(async () => status);
    static install = jest.fn(async () => true);
  }
  if (local) Object.defineProperty(SR.prototype, 'processLocally', { value: false, writable: true });
  g.SpeechRecognition = SR;
  return SR;
}
const heard = (text: string) => ({ results: [[{ transcript: text }]] });

beforeEach(async () => { made = []; brand('Google Chrome'); await i18n.changeLanguage('en'); });
afterEach(() => { delete g.SpeechRecognition; });

it('is unavailable unless the browser can do it without a server', async () => {
  expect(await dictationReady('en-US')).toBe(false);
  browser('available', false);
  expect(await dictationReady('en-US')).toBe(false);
  browser('unavailable');
  expect(await dictationReady('en-US')).toBe(false);
  const SR = browser('available');
  expect(await dictationReady('en-US')).toBe(true);
  expect(SR.available).toHaveBeenCalledWith({ langs: ['en-US'], processLocally: true });
});

it('never even asks outside Chrome, where asking can crash the page', async () => {
  const SR = browser('available');
  brand('Chromium');
  expect(await dictationReady('en-US')).toBe(false);
  expect(SR.available).not.toHaveBeenCalled();
});

it('always asks for on-device recognition, and brings the language first when it is missing', async () => {
  const SR = browser('downloadable');
  startDictation('es-US', { onText: jest.fn(), onEnd: jest.fn() });
  await act(async () => {});
  expect(SR.install).toHaveBeenCalledWith({ langs: ['es-US'], processLocally: true });
  expect(made[0].processLocally).toBe(true);
  expect(made[0].lang).toBe('es-US');
  expect(made[0].start).toHaveBeenCalled();
});

it('types after what is already written and ignores words once it is closed', async () => {
  browser('available');
  const onChange = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<DictateButton value="Long day." maxLength={30} onChange={onChange} />);
  });
  const press = (key: string) =>
    act(async () => {
      tree.root.findAll((n) => n.props.accessibilityLabel === i18n.t(key) && !!n.props.onPress)[0].props.onPress();
    });
  await press('context.say');
  act(() => made[0].onresult(heard('then a walk')));
  expect(onChange).toHaveBeenLastCalledWith('Long day. then a walk');
  act(() => made[0].onresult(heard('then a walk home in the rain')));
  expect(onChange.mock.lastCall![0]).toHaveLength(30);
  await press('context.stopListening');
  expect(made[0].stop).toHaveBeenCalled();
  act(() => made[0].onend());
  await press('context.say');
  act(() => tree.unmount());
  onChange.mockClear();
  made[1].onresult(heard('late'));
  expect(onChange).not.toHaveBeenCalled();
});
