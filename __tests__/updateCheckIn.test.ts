jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

import { createMemoryDb } from '../src/storage/memoryDb';
import {
  CheckInNotFoundError,
  listAll,
  saveCheckIn,
  SQL,
  updateCheckIn,
} from '../src/storage/repository';
import type { NewCheckIn } from '../src/storage/types';

const input: NewCheckIn = {
  direction: 'inside-out',
  entries: [{ coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' }],
  who: 'Sam',
  what: 'Synthetic note',
  where: null,
  createdAt: '2026-03-03T10:00:00.000Z',
};

describe('updateCheckIn', () => {
  it('trims context, stores blank text as null and leaves feelings and time alone', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input);
    const other = await saveCheckIn(db, { ...input, createdAt: '2026-03-02T10:00:00.000Z' });
    const entriesBefore = db.tables.entries;

    const stored = await updateCheckIn(db, saved.id, { who: '   ', what: '  New note ', where: ' Park ' });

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
    await updateCheckIn(db, saved.id, { who: 'A', what: 'B', where: 'C' });
    expect(run).toHaveBeenCalledWith(SQL.updateContext, ['A', 'B', 'C', saved.id]);
  });

  it('throws CheckInNotFoundError when no check-in has the id', async () => {
    const db = createMemoryDb();
    await saveCheckIn(db, input);
    await expect(updateCheckIn(db, 'missing', { who: 'A', what: null, where: null })).rejects.toBeInstanceOf(
      CheckInNotFoundError,
    );
    expect(db.tables.checkIns[0].who).toBe('Sam');
  });

  it('changes the time and the feelings only when given, and keeps the rest', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input);
    const fear = { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.tight-chest' };
    const context = { who: 'Sam', what: 'Synthetic note', where: null };
    await updateCheckIn(db, saved.id, {
      ...context,
      when: { createdAt: '2026-03-01T18:00:00.000Z', allDay: true },
      entries: [fear, ...saved.entries],
    });
    expect(await listAll(db)).toEqual([
      { ...saved, createdAt: '2026-03-01T18:00:00.000Z', allDay: true, entries: [fear, ...saved.entries] },
    ]);
    await updateCheckIn(db, saved.id, { ...context, when: { createdAt: saved.createdAt, allDay: false } });
    expect(await listAll(db)).toEqual([{ ...saved, entries: [fear, ...saved.entries] }]);
  });

  it('refuses an empty list of feelings and leaves the check-in whole when a write fails', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input);
    await expect(updateCheckIn(db, saved.id, { entries: [] })).rejects.toThrow('1 to 3');
    const run = db.runAsync.bind(db);
    jest.spyOn(db, 'runAsync').mockImplementation((sql, params) =>
      sql === SQL.insertEntry ? Promise.reject(new Error('disk full')) : run(sql, params),
    );
    await expect(updateCheckIn(db, saved.id, { who: 'X', entries: saved.entries })).rejects.toThrow('disk full');
    expect(await listAll(db)).toEqual([saved]);
  });
});
