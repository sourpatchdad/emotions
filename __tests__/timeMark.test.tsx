import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { ClipPath } from 'react-native-svg';
import { TimeMark, type Moment } from '../src/components/ui/TimeMark';

const MOMENTS: Moment[] = ['sunrise', 'sun', 'moon', 'day'];

function draw(node: React.ReactElement) {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(node);
  });
  return tree;
}

it('draws every time of day itself, with no emoji, and hides it from screen readers', () => {
  const drawings = MOMENTS.map((moment) => {
    const tree = draw(<TimeMark moment={moment} />);
    expect(tree.root.findAllByType(Text)).toHaveLength(0);
    expect(tree.root.findAll((n) => n.props['aria-hidden'] === true).length).toBeGreaterThan(0);
    return JSON.stringify(tree.toJSON());
  });
  expect(new Set(drawings).size).toBe(MOMENTS.length);
});

it('shares no ids between two on a page', () => {
  const tree = draw(<>{MOMENTS.map((m) => <TimeMark key={m} moment={m} />)}</>);
  const ids = tree.root.findAllByType(ClipPath).map((n) => n.props.id);
  expect(new Set(ids).size).toBe(ids.length);
});
