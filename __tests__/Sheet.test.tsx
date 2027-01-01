import React from 'react';
import { Dimensions, KeyboardAvoidingView, Modal, Text } from 'react-native';
import { act } from 'react-test-renderer';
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

it.each([[true, 69 - 34], [false, 69]])('puts what is under the page over the keyboard, though the page begins lower than the screen (footer: %s)', async (footer, lower) => {
  const { root, close } = await show(page(true, jest.fn(), footer));
  const avoiding = () => root.findByType(KeyboardAvoidingView).props;
  act(() => avoiding().onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 393, height: screen - 69 } } }));
  expect(avoiding().keyboardVerticalOffset).toBe(lower);
  await close();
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
