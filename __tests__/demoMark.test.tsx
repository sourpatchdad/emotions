import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import TestRenderer, { act } from 'react-test-renderer';
import i18n from '../src/i18n';
import { en, es } from '../src/i18n/locales';
import { DemoMark } from '../src/ui/DemoMark';
import { readBuild } from '../src/ui/demoBuild';

const mockBuild = { version: '1.0.0', commit: 'abc1234'.padEnd(40, '0'), made: '2026-12-30T21:15:00.000Z' };
let mockDemo: typeof mockBuild | null = mockBuild;
let mockNewer = false;
jest.mock('../src/ui/demoBuild', () =>
  Object.defineProperty({ ...jest.requireActual('../src/ui/demoBuild'), useNewer: () => mockNewer, lookForNewer: jest.fn() }, 'DEMO', { get: () => mockDemo }),
);

// The web build reads the .web file wherever this is imported.
const { DemoMark: InBrowser } = jest.requireActual<typeof import('../src/ui/DemoMark')>('../src/ui/DemoMark.web');
const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

let tree: TestRenderer.ReactTestRenderer;
const show = (mark: React.ReactElement) => act(async () => void (tree = TestRenderer.create(<SafeAreaProvider initialMetrics={metrics}>{mark}</SafeAreaProvider>)));
const texts = () => tree.root.findAllByType(Text).map((n) => n.props.children);

afterEach(async () => {
  mockDemo = mockBuild;
  mockNewer = false;
  await act(async () => tree.unmount());
  await i18n.changeLanguage('en');
});

it('is in no other web build', async () => {
  mockDemo = null;
  await show(<InBrowser />);
  expect(texts()).toEqual([]);
});

it('is not in the installed app', async () => {
  await show(<DemoMark />);
  expect(texts()).toEqual([]);
});

it.each([['en', en], ['es', es]] as const)('is one word in a browser until someone taps it, in %s', async (lang, { demo }) => {
  await i18n.changeLanguage(lang);
  await show(<InBrowser />);
  expect(texts()).toEqual([demo.mark]);
  const mark = tree.root.findAll((n) => n.props.accessibilityLabel === demo.about && n.props.onPress)[0];
  await act(async () => mark.props.onPress());
  expect(texts()).toEqual(expect.arrayContaining([demo.about, demo.what, demo.where, demo.try, demo.refresh, demo.keeps, expect.stringMatching(/1\.0\.0.*abc1234/)]));
  expect(texts()).not.toContain(demo.newer);
});

it('says when there is a newer one, and waits for a tap', async () => {
  mockNewer = true;
  await show(<InBrowser />);
  expect(texts()).toEqual([en.demo.markNewer]);
});

it.each([undefined, '', '1.0.0 abc1234 2026-12-30T21:15:00Z', `1.0.0 ${mockBuild.commit} soon`])('takes %p for an ordinary build', (said) => {
  expect(readBuild(said)).toBeNull();
});

it('reads what a demo build says about itself', () => {
  expect(readBuild(`1.0.0 ${mockBuild.commit} ${mockBuild.made}`)).toEqual(mockBuild);
});
