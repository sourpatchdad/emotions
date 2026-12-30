import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import type { CheckIn } from '../src/storage/types';

const mockFiles = { saveTextFile: jest.fn(), pickTextFile: jest.fn() };
jest.mock('../src/features/backup/files', () => ({
  backupSupported: true,
  saveTextFile: (...args: unknown[]) => mockFiles.saveTextFile(...args),
  pickTextFile: () => mockFiles.pickTextFile(),
}));

const mockState = { ready: true, error: null, checkIns: [] as CheckIn[], reload: jest.fn(), restore: jest.fn() };
jest.mock('../src/storage', () => ({ useCheckIns: () => mockState }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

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

beforeEach(() => {
  jest.resetAllMocks();
  mockState.checkIns = [checkIn];
  mockState.reload.mockImplementation(async () => mockState.checkIns);
  act(() => {
    tree = TestRenderer.create(<BackupBlock />);
  });
});
afterEach(() => act(() => tree.unmount()));

it.each([
  ['shared', 'settings.copySaved'],
  ['downloaded', 'settings.copyDownloaded'],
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
  [0, 'Every check-in in this copy is already here.'],
])('says how many it added: %i', async (added, message) => {
  mockFiles.pickTextFile.mockResolvedValue(serializeBackup([checkIn], new Date()));
  mockState.restore.mockResolvedValue(added);
  await press('settings.restoreCopy');
  expect(mockState.restore).toHaveBeenCalledWith([checkIn]);
  expect(texts()).toContain(message);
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
