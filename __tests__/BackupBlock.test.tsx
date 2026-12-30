import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import type { CheckIn } from '../src/domain/checkIn';

const mockFiles = { saveTextFile: jest.fn(), pickTextFile: jest.fn() };
jest.mock('../src/features/backup/files', () => ({
  saveTextFile: (...args: unknown[]) => mockFiles.saveTextFile(...args),
  pickTextFile: () => mockFiles.pickTextFile(),
}));

const mockState = { ready: true, error: null as Error | null, checkIns: [] as CheckIn[], reload: jest.fn(), restore: jest.fn() };
jest.mock('../src/storage', () => ({ useCheckIns: () => mockState }));
let mockInBrowser = false;
jest.mock('../src/storage/where', () =>
  Object.defineProperty({ ...jest.requireActual('../src/storage/where') }, 'inBrowser', { get: () => mockInBrowser }),
);

import i18n from '../src/i18n';
import { BackupBlock } from '../src/features/settings/BackupBlock';
import { serializeBackup } from '../src/features/backup/backupFile';

const checkIn: CheckIn = {
  id: 'a',
  createdAt: '2026-03-01T09:00:00.000Z',
  direction: 'inside-out',
  entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' }],
  who: 'Sam',
  what: null,
  where: null,
};

let tree: TestRenderer.ReactTestRenderer;
const texts = () => tree.root.findAllByType(Text).map((n) => n.props.children);
const button = (key: string) => tree.root.findByProps({ label: i18n.t(key) });
const press = (key: string) => act(async () => button(key).props.onPress());
const render = () =>
  act(async () => {
    tree = TestRenderer.create(<BackupBlock />);
  });

beforeEach(async () => {
  [...Object.values(mockFiles), mockState.reload, mockState.restore].forEach((mock) => mock.mockReset());
  mockInBrowser = false;
  mockState.checkIns = [checkIn];
  mockState.error = null;
  mockState.reload.mockImplementation(async () => mockState.checkIns);
  await render();
});
afterEach(() => act(() => tree.unmount()));

it.each([
  ['shared', 'settings.copyShared'],
  ['downloaded', 'settings.copyDownloaded'],
  ['saved', 'settings.copySaved'],
])('saves a dated copy and says where it went when %s', async (result, message) => {
  mockFiles.saveTextFile.mockResolvedValue(result);
  await press('settings.saveCopy');
  const [name, text] = mockFiles.saveTextFile.mock.calls[0];
  expect(name).toMatch(/^feelings-check-ins-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(text).checkIns).toEqual([checkIn]);
  expect(texts()).toContain(i18n.t(message));
});

it('saves what is in storage, not what this tab loaded earlier', async () => {
  const other = { ...checkIn, id: 'from-another-tab' };
  mockState.reload.mockResolvedValue([other, checkIn]);
  mockFiles.saveTextFile.mockResolvedValue('downloaded');
  await press('settings.saveCopy');
  expect(JSON.parse(mockFiles.saveTextFile.mock.calls[0][1]).checkIns).toEqual([other, checkIn]);
});

it('stays quiet when the person closes the share sheet or the file picker', async () => {
  const before = texts();
  mockFiles.saveTextFile.mockResolvedValue('cancelled');
  await press('settings.saveCopy');
  mockFiles.pickTextFile.mockResolvedValue(null);
  await press('settings.restoreCopy');
  expect(texts()).toEqual(before);
  expect(mockState.restore).not.toHaveBeenCalled();
});

it('has nothing to save without check-ins, but can still restore', () => {
  mockState.checkIns = [];
  act(() => tree.update(<BackupBlock />));
  expect(button('settings.saveCopy').props.disabled).toBe(true);
  expect(button('settings.restoreCopy').props.disabled).toBeFalsy();
});

it.each([
  [1, '1 check-in added.'],
  [3, '3 check-ins added.'],
  [1234, '1,234 check-ins added.'],
  [0, 'Every check-in in this copy is already here. Nothing was added.'],
])('says how many it added: %i', async (added, message) => {
  mockFiles.pickTextFile.mockResolvedValue(serializeBackup([checkIn], new Date()));
  mockState.restore.mockResolvedValue(added);
  await press('settings.restoreCopy');
  expect(mockState.restore).toHaveBeenCalledWith([checkIn]);
  expect(texts()).toContain(message);
});

it('says it is working until every check-in is added', async () => {
  let finish = (_added: number) => {};
  mockFiles.pickTextFile.mockResolvedValue(serializeBackup([checkIn], new Date()));
  mockState.restore.mockReturnValue(new Promise<number>((resolve) => (finish = resolve)));
  await press('settings.restoreCopy');
  expect(texts()).toContain(i18n.t('settings.restoring'));
  expect(button('settings.restoreCopy').props.disabled).toBe(true);
  await act(async () => finish(2));
  expect(texts()).toContain('2 check-ins added.');
  expect(button('settings.restoreCopy').props.disabled).toBe(false);
});

it('asks for an update when the copy comes from a newer version', async () => {
  mockFiles.pickTextFile.mockResolvedValue(JSON.stringify({ app: 'feelings-wheel', version: 99, checkIns: [] }));
  await press('settings.restoreCopy');
  expect(mockState.restore).not.toHaveBeenCalled();
  expect(texts()).toContain(i18n.t('settings.restoreNewer'));
});

it('says so when the file is not a copy, and when restoring fails', async () => {
  mockFiles.pickTextFile.mockResolvedValue('not a copy');
  await press('settings.restoreCopy');
  expect(mockState.restore).not.toHaveBeenCalled();
  expect(texts()).toContain(i18n.t('settings.restoreUnreadable'));
  mockFiles.pickTextFile.mockResolvedValue(serializeBackup([checkIn], new Date()));
  mockState.restore.mockRejectedValue(new Error('write failed'));
  await press('settings.restoreCopy');
  expect(texts()).toContain(i18n.t('settings.restoreFailed'));
});

it('says a copy failed when it could not be written', async () => {
  mockFiles.saveTextFile.mockRejectedValue(new Error('no room'));
  await press('settings.saveCopy');
  expect(texts()).toContain(i18n.t('settings.copyFailed'));
});

describe('where check-ins are kept', () => {
  const persisted = jest.fn();
  beforeEach(() => {
    Object.defineProperty(globalThis.navigator, 'storage', { configurable: true, value: { persisted } });
  });
  afterEach(() => {
    Reflect.deleteProperty(globalThis.navigator, 'storage');
  });
  const remount = async () => {
    act(() => tree.unmount());
    await render();
  };

  it('is this device on a phone', () => {
    expect(texts()).toEqual(expect.arrayContaining(['1 check-in', i18n.t('settings.keptOnDevice')]));
    expect(texts()).not.toContain(i18n.t('settings.keptInBrowser'));
  });

  it.each([true, false])('is this browser on the web, and says it is protected only when it is: %s', async (kept) => {
    mockInBrowser = true;
    persisted.mockResolvedValue(kept);
    await remount();
    expect(texts()).toContain(i18n.t('settings.keptInBrowser'));
    expect(texts()).not.toContain(i18n.t('settings.keptOnDevice'));
    expect(texts().includes(i18n.t('settings.keptPersistent'))).toBe(kept);
  });

  it('names the problem instead of a count when they cannot be read', async () => {
    mockState.error = new Error('locked');
    mockState.checkIns = [];
    await remount();
    expect(texts()).toContain(i18n.t('common.storageBlockedDevice'));
    expect(texts()).not.toContain(i18n.t('settings.countNone'));
    expect(button('settings.saveCopy').props.disabled).toBe(true);
  });
});
