import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { dictationWay, startDictation } from '../src/speech/dictation.web';
import i18n from '../src/i18n';

jest.mock('../src/speech/dictation', () => jest.requireActual('../src/speech/dictation.web'));
import { DictateButton } from '../src/ui/entry/DictateButton';
import { ContextFields } from '../src/ui/entry/ContextFields';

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
  expect(await dictationWay('en-US')).toBe('computer');
  browser('available', false);
  expect(await dictationWay('en-US')).toBe('computer');
  browser('unavailable');
  expect(await dictationWay('en-US')).toBe('computer');
  const SR = browser('available');
  expect(await dictationWay('en-US')).toBe('device');
  expect(SR.available).toHaveBeenCalledWith({ langs: ['en-US'], processLocally: true });
});

it('never even asks outside Chrome, where asking can crash the page', async () => {
  const SR = browser('available');
  brand('Chromium');
  expect(await dictationWay('en-US')).toBe('computer');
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

it('stops when the person types, so what they typed stays', async () => {
  browser('available');
  const onChange = jest.fn();
  const button = (value: string) => <DictateButton value={value} maxLength={90} onChange={onChange} onType={jest.fn()} />;
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(button(''));
  });
  await act(async () => tree.root.findAll((n) => n.props.accessibilityLabel === i18n.t('context.say') && !!n.props.onPress)[0].props.onPress());
  act(() => made[0].onresult(heard('long bay')));
  act(() => tree.update(button('long bay')));
  expect(made[0].stop).not.toHaveBeenCalled();
  act(() => tree.update(button('long day')));
  expect(made[0].stop).toHaveBeenCalled();
  onChange.mockClear();
  act(() => made[0].onresult(heard('long bay today')));
  expect(onChange).not.toHaveBeenCalled();
});

it('types after what is already written and ignores words once it is closed', async () => {
  browser('available');
  const onChange = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<DictateButton value="Long day." maxLength={30} onChange={onChange} onType={jest.fn()} />);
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

it('opens the keyboard where the app cannot listen by itself', async () => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((q: string) => ({ matches: q === '(pointer: coarse)' })) as unknown as typeof media;
  try {
    const onType = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(<DictateButton value="" maxLength={30} onChange={jest.fn()} onType={onType} />);
    });
    act(() => tree.root.findAll((n) => n.props.accessibilityLabel === i18n.t('context.say') && !!n.props.onPress)[0].props.onPress());
    expect(onType).toHaveBeenCalledTimes(1);
    expect(made).toHaveLength(0);
  } finally {
    globalThis.matchMedia = media;
  }
});

it('is there on a computer that cannot listen for the app, and says which keys can', async () => {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<ContextFields value={{ who: '', what: '', where: '' }} onChange={jest.fn()} editable recent={{ who: [], where: [] }} />);
  });
  act(() => tree.root.findAll((n) => n.props.accessibilityLabel === i18n.t('context.say') && !!n.props.onPress)[0].props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain(i18n.t('context.useComputerMic'));
  expect(made).toHaveLength(0);
});

it('points to the keyboard microphone in the box until the box is left', async () => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((q: string) => ({ matches: q === '(pointer: coarse)' })) as unknown as typeof media;
  try {
    const recent = { who: [], where: [] };
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <ContextFields value={{ who: '', what: '', where: '' }} onChange={jest.fn()} editable recent={recent} />,
      );
    });
    const shown = () => JSON.stringify(tree.toJSON());
    const hint = i18n.t('context.useKeyboardMic');
    expect(shown()).not.toContain(hint);
    act(() => tree.root.findAll((n) => n.props.accessibilityLabel === i18n.t('context.say') && !!n.props.onPress)[0].props.onPress());
    // Over the note, where the keyboard cannot cover it, and gone once the note is left.
    expect(shown().indexOf(hint)).toBeGreaterThan(0);
    expect(shown().indexOf(hint)).toBeLessThan(shown().indexOf(`"placeholder":"${i18n.t('context.what')}"`));
    act(() => tree.root.findAll((n) => n.props.placeholder === i18n.t('context.what') && !!n.props.onBlur)[0].props.onBlur());
    expect(shown()).not.toContain(hint);
  } finally {
    globalThis.matchMedia = media;
  }
});
