import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { CheckInsProvider, useCheckIns, type CheckInsState, type NewCheckIn } from '../src/storage';
import { createMemoryDb } from '../src/storage/memoryDb';
import { listAll, saveCheckIn, type CheckInDb } from '../src/storage/repository';

jest.mock('../src/storage/database', () => ({}));
jest.mock('expo-crypto', () => {
  let id = 0;
  return { randomUUID: () => String(++id) };
});

const input: NewCheckIn = {
  direction: 'inside-out',
  entries: [{ coreId: 'a', nuanceId: 'a.b', symptomId: 'a.b.c' }],
  who: null,
  what: null,
  where: null,
};

let state: CheckInsState;
let tree: TestRenderer.ReactTestRenderer;

function Probe() {
  state = useCheckIns();
  return null;
}

async function mount(openDatabase: () => Promise<CheckInDb>) {
  await act(async () => {
    tree = TestRenderer.create(
      <CheckInsProvider openDatabase={openDatabase}>
        <Probe />
      </CheckInsProvider>,
    );
  });
}

afterEach(() => act(() => tree.unmount()));

it.each(['open', 'read'])('recovers history on save after a failed %s', async (stage) => {
  const db = createMemoryDb();
  const prior = await saveCheckIn(db, { ...input, createdAt: '2020-01-01' });
  const open = jest.fn(async () => db);
  const failure = new Error('unavailable');
  if (stage === 'open') open.mockRejectedValueOnce(failure);
  else jest.spyOn(db, 'getAllAsync').mockRejectedValueOnce(failure);
  await mount(open);
  expect(state.error).toBe(failure);
  await act(async () => {
    await state.save(input);
  });
  expect(state.error).toBeNull();
  expect(state.checkIns).toEqual(await listAll(db));
  expect(state.checkIns[1]).toEqual(prior);
  expect(open).toHaveBeenCalledTimes(stage === 'open' ? 2 : 1);
});

it('keeps a concurrent delete outside a failed save transaction', async () => {
  const db = createMemoryDb();
  const prior = await saveCheckIn(db, input);
  await mount(async () => db);
  const run = db.runAsync.bind(db);
  jest.spyOn(db, 'runAsync').mockImplementationOnce(async (sql, params) => {
    await run(sql, params);
    throw new Error('write failed');
  });
  await act(async () => {
    await Promise.all([
      expect(state.save(input)).rejects.toThrow('write failed'),
      state.remove(prior.id),
    ]);
  });
  expect(state.checkIns).toEqual([]);
  expect(await listAll(db)).toEqual([]);
});

it('updates context in place and keeps newest-first order', async () => {
  const db = createMemoryDb();
  const older = await saveCheckIn(db, { ...input, createdAt: '2020-01-01T00:00:00.000Z' });
  const newer = await saveCheckIn(db, { ...input, createdAt: '2020-01-02T00:00:00.000Z', who: 'Sam' });
  await mount(async () => db);
  await act(async () => {
    await state.update(older.id, { who: '  Alex ', what: ' ', where: 'Park' });
  });
  expect(state.checkIns.map((c) => c.id)).toEqual([newer.id, older.id]);
  expect(state.checkIns[1]).toEqual({ ...older, who: 'Alex', what: null, where: 'Park' });
  expect(state.checkIns[0]).toEqual(newer);
  expect(state.checkIns).toEqual(await listAll(db));
});

it('leaves state unchanged when an update fails', async () => {
  const db = createMemoryDb();
  await saveCheckIn(db, { ...input, who: 'Sam' });
  await mount(async () => db);
  const before = state.checkIns;
  jest.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('write failed'));
  await act(async () => {
    await expect(state.update(before[0].id, { who: 'Alex', what: null, where: null })).rejects.toThrow(
      'write failed',
    );
  });
  expect(state.checkIns).toBe(before);
  expect(state.checkIns[0].who).toBe('Sam');
  expect(await listAll(db)).toEqual(before);
});

it('rejects an update for a check-in that is gone', async () => {
  const db = createMemoryDb();
  await mount(async () => db);
  await act(async () => {
    await expect(state.update('missing', { who: 'Alex', what: null, where: null })).rejects.toThrow(
      'No check-in',
    );
  });
  expect(state.checkIns).toEqual([]);
});

it('shows restored check-ins at once, newest first', async () => {
  const db = createMemoryDb();
  await saveCheckIn(db, { ...input, createdAt: '2020-01-02' });
  await mount(async () => db);
  const copy = { ...input, id: 'copied', createdAt: '2020-01-03T00:00:00.000Z' };
  let added = 0;
  await act(async () => {
    added = await state.restore([copy]);
  });
  expect(added).toBe(1);
  expect(state.checkIns.map((c) => c.id)[0]).toBe('copied');
  expect(state.checkIns).toEqual(await listAll(db));
});

it('reads check-ins another tab saved when it reloads', async () => {
  const db = createMemoryDb();
  await mount(async () => db);
  const other = await saveCheckIn(db, input);
  expect(state.checkIns).toEqual([]);
  let all: unknown;
  await act(async () => {
    all = await state.reload();
  });
  expect(all).toEqual([other]);
  expect(state.checkIns).toEqual([other]);
});
