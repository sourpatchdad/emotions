jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

import { createMemoryDb } from '../src/db/memoryDb';
import {
  CheckInNotFoundError,
  listAll,
  saveCheckIn,
  SQL,
  updateCheckInContext,
} from '../src/db/repository';
import type { NewCheckIn } from '../src/db/types';

const input: NewCheckIn = {
  direction: 'inside-out',
  entries: [{ coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' }],
  who: 'Sam',
  what: 'Synthetic note',
  where: null,
  createdAt: '2026-03-03T10:00:00.000Z',
};

describe('updateCheckInContext', () => {
  it('trims context, stores blank text as null and leaves feelings and time alone', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input);
    const other = await saveCheckIn(db, { ...input, createdAt: '2026-03-02T10:00:00.000Z' });
    const entriesBefore = db.tables.entries;

    const stored = await updateCheckInContext(db, saved.id, { who: '   ', what: '  New note ', where: ' Park ' });

    expect(stored).toEqual({ who: null, what: 'New note', where: 'Park' });
    const [first, second] = await listAll(db);
    expect(first).toEqual({ ...saved, who: null, what: 'New note', where: 'Park' });
    expect(second).toEqual(other);
    expect(db.tables.entries).toEqual(entriesBefore);
  });

  it('binds who, what, place and the id in that order', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input);
    const run = jest.spyOn(db, 'runAsync');
    await updateCheckInContext(db, saved.id, { who: 'A', what: 'B', where: 'C' });
    expect(run).toHaveBeenCalledWith(SQL.updateContext, ['A', 'B', 'C', saved.id]);
  });

  it('throws CheckInNotFoundError when no check-in has the id', async () => {
    const db = createMemoryDb();
    await saveCheckIn(db, input);
    await expect(updateCheckInContext(db, 'missing', { who: 'A', what: null, where: null })).rejects.toBeInstanceOf(
      CheckInNotFoundError,
    );
    expect(db.tables.checkIns[0].who).toBe('Sam');
  });
});
