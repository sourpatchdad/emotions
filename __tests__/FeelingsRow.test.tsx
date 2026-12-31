import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { FeelingsRow } from '../src/features/patterns/FeelingsRow';
import i18n from '../src/i18n';

it('settles on pages when one feeling is wider than the room between the arrows', async () => {
  await i18n.changeLanguage('en');
  const items = [
    { id: 'joy', label: 'Joy', feeling: true, own: 90 },
    { id: 'discomfort.uncomfortable', label: 'Uncomfortable', feeling: true, own: 300 },
  ];
  let page!: ReactTestRenderer;
  await act(async () => void (page = create(<FeelingsRow items={items} picked={null} onPick={() => {}}><Text>calendar</Text></FeelingsRow>)));
  const drawn = () => page.root.findAll((n: ReactTestInstance) => typeof n.type === 'string' && !!n.props.onLayout);
  const lay = (n: ReactTestInstance, width: number) => act(async () => n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 44 } } }));
  await lay(drawn()[0], 390);
  const paged = () => page.root.findAllByType(ScrollView).length > 0;
  const seen: boolean[] = [];
  for (let i = 0; i < 8; i++) {
    const room = paged() ? 250 : 374;
    for (const { label, own } of items) {
      const one = drawn().filter((n) => StyleSheet.flatten(n.props.style)?.maxWidth === '100%' && n.findAll((x) => x.props.accessibilityLabel === label).length > 0)[0];
      await lay(one, Math.min(own, room));
    }
    seen.push(paged());
  }
  expect(seen.slice(1)).toEqual(Array(7).fill(true));
  await act(async () => page.unmount());
});
