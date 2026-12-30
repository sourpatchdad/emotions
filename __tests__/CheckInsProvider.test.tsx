import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import type { NewCheckIn } from '../src/domain/checkIn';
import { CheckInsProvider, useCheckIns, type CheckInsState } from '../src/storage';
import type { CheckInStore } from '../src/storage/store';
import { memoryStore } from './helpers/memoryStore';
import { made } from './helpers/screen';

const input: NewCheckIn = { direction: 'inside-out', entries: [{ coreId: 'joy', nuanceId: null, symptomId: null }], who: null, what: null, where: null };
const older = made('older', new Date(2020, 0, 1));
const newer = made('newer', new Date(2020, 0, 2), { who: 'Sam' });

let state: CheckInsState;
let tree: TestRenderer.ReactTestRenderer;
function Probe() {
  state = useCheckIns();
  return null;
}
const mount = (openStore: () => Promise<CheckInStore>) =>
  act(async () => {
    tree = TestRenderer.create(
      <CheckInsProvider openStore={openStore}>
        <Probe />
      </CheckInsProvider>,
    );
  });

afterEach(() => act(() => tree.unmount()));

it.each(['open', 'read'])('tries again on the next save after a failed %s', async (stage) => {
  const store = memoryStore([older]);
  const open = jest.fn(async () => store);
  const failure = new Error('unavailable');
  if (stage === 'open') open.mockRejectedValueOnce(failure);
  else jest.spyOn(store, 'list').mockRejectedValueOnce(failure);
  await mount(open);
  expect(state).toMatchObject({ ready: true, error: failure, checkIns: [] });
  await act(async () => void (await state.save(input)));
  expect(state.error).toBeNull();
  expect(state.checkIns).toEqual(await store.list());
  expect(state.checkIns).toHaveLength(2);
});

it('keeps a delete that follows a failed save', async () => {
  const store = memoryStore([older]);
  await mount(async () => store);
  jest.spyOn(store, 'save').mockRejectedValueOnce(new Error('write failed'));
  await act(async () => {
    await Promise.all([expect(state.save(input)).rejects.toThrow('write failed'), state.remove('older')]);
  });
  expect(state.checkIns).toEqual([]);
});

it('updates in place and keeps the newest first', async () => {
  await mount(async () => memoryStore([older, newer]));
  await act(async () => void (await state.update('older', { who: '  Alex ', what: ' ', where: 'Park' })));
  expect(state.checkIns).toEqual([newer, { ...older, who: 'Alex', what: null, where: 'Park' }]);
});

it('leaves everything as it was when an update fails', async () => {
  const store = memoryStore([older]);
  await mount(async () => store);
  const before = state.checkIns;
  jest.spyOn(store, 'update').mockRejectedValueOnce(new Error('write failed'));
  await act(async () => void (await expect(state.update('older', { who: 'Alex' })).rejects.toThrow('write failed')));
  expect(state.checkIns).toBe(before);
});

it('shows restored check-ins at once, newest first', async () => {
  await mount(async () => memoryStore([older]));
  let added = 0;
  await act(async () => void (added = await state.restore([newer, older])));
  expect(added).toBe(1);
  expect(state.checkIns).toEqual([newer, older]);
});

it('reads again when another tab changes what is stored', async () => {
  const store = memoryStore([older]);
  let told = () => {};
  await mount(async () => ({ ...store, watch: (listener: () => void) => ((told = listener), () => undefined) }));
  store.all.set('newer', newer);
  await act(async () => told());
  expect(state.checkIns).toEqual([newer, older]);
});

it('takes in what is kept elsewhere before a saved copy is made, and makes one even if that fails', async () => {
  const store = memoryStore([older]);
  store.catchUp = jest.fn(async () => void (await store.restore([newer])));
  await mount(async () => store);
  await act(async () => expect(await state.reload()).toEqual([newer, older]));
  expect(state.checkIns).toEqual([newer, older]);
  store.catchUp = jest.fn().mockRejectedValue(new Error('no room'));
  await act(async () => expect(await state.reload()).toEqual([newer, older]));
});
