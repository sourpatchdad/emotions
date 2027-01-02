import React from 'react';
import { Dimensions, Keyboard, Modal, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { act, type ReactTestInstance } from 'react-test-renderer';
import { AboveKeyboard } from '../src/ui/AboveKeyboard';
import { PillButton } from '../src/ui/PillButton';
import { Sheet } from '../src/ui/Sheet';
import { show } from './helpers/screen';

jest.mock('../src/settings/store', () => ({ readSetting: () => null, writeSetting: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }) }));

const screen = Dimensions.get('window').height;
const page = (visible: boolean, onClose = jest.fn(), footer = true) => (
  <Sheet visible={visible} onClose={onClose} title="A page" footer={footer ? <PillButton label="Save" onPress={jest.fn()} /> : undefined}>
    <Text>What it holds</Text>
  </Sheet>
);

describe('above the keyboard', () => {
  type Listener = (event: object) => void;
  const KEYBOARD = 336;
  let hear: Record<string, Listener>;
  beforeEach(() => {
    hear = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, listener: Listener) => {
      hear[name] = listener;
      return { remove: () => delete hear[name] };
    }) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  const comes = (screenY = screen - KEYBOARD) => act(() => hear.keyboardWillShow({ duration: 250, easing: 'keyboard', endCoordinates: { screenY, height: KEYBOARD, screenX: 0, width: 393 } }));
  const leaves = () => act(() => hear.keyboardWillHide({ duration: 250, easing: 'keyboard', endCoordinates: { screenY: screen, height: KEYBOARD, screenX: 0, width: 393 } }));
  const room = (root: ReactTestInstance) => (StyleSheet.flatten(root.findByType(AboveKeyboard).findByType(View).props.style) as ViewStyle).paddingBottom;

  it('puts what is under the page over the keyboard, and the room for the home indicator under it', async () => {
    const { root, close } = await show(page(true, jest.fn(), true));
    expect(room(root)).toBe(0);
    comes();
    expect(room(root)).toBe(KEYBOARD - 34);
    leaves();
    expect(room(root)).toBe(0);
    await close();
    expect(hear).toEqual({});
  });

  it('counts a footer that comes or goes while the keyboard stays', async () => {
    const { root, update, close } = await show(page(true, jest.fn(), false));
    comes();
    expect(room(root)).toBe(KEYBOARD);
    await update(page(true, jest.fn(), true));
    expect(room(root)).toBe(KEYBOARD - 34);
    await update(page(true, jest.fn(), false));
    expect(room(root)).toBe(KEYBOARD);
    await close();
  });

  it('leaves no room for a keyboard that iOS puts at the top of the screen, as it does when movement is reduced', async () => {
    const { root, close } = await show(page(true));
    comes();
    comes(0);
    expect(room(root)).toBe(0);
    await close();
  });
});

it('keeps what it holds while it slides away, and is left only once', async () => {
  const onClose = jest.fn();
  const { root, update, close } = await show(page(true, onClose));
  // What iOS has until the page is gone is what the Modal was given last.
  type Held = React.ReactElement<{ title: string; children: React.ReactNode; onClose: () => void }>;
  const given = () => root.findByType(Modal).props.children as React.ReactElement<{ value: boolean; children: Held }>;
  const inside = () => given().props.children;
  expect(given().props.value).toBe(false);
  inside().props.onClose();
  expect(onClose).toHaveBeenCalledTimes(1);
  await update(page(false, onClose));
  // What listens or plays inside stops now, and not once the page is gone.
  expect(given().props.value).toBe(true);
  expect(inside().props.title).toBe('A page');
  expect(inside().props.children).toEqual(<Text>What it holds</Text>);
  inside().props.onClose();
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(root.findByType(Modal).props.backdropColor).toBeTruthy();
  await close();
});
