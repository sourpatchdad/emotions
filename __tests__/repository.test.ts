jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

import { createMemoryDb } from '../src/storage/memoryDb';
import {
  CheckInValidationError,
  deleteCheckIn,
  listAll,
  listCheckIns,
  saveCheckIn,
  SQL,
  type BindValue,
  type CheckInDb,
} from '../src/storage/repository';
import type { EntryRecord, NewCheckIn } from '../src/storage/types';

const entry = (core: string, nuance = 'excited', symptom = 'racing-heart'): EntryRecord => ({
  coreId: core,
  nuanceId: `${core}.${nuance}`,
  symptomId: `${core}.${nuance}.${symptom}`,
});

const input = (overrides: Partial<NewCheckIn> = {}): NewCheckIn => ({
  direction: 'inside-out',
  entries: [entry('joy')],
  who: null,
  what: null,
  where: null,
  ...overrides,
});

describe('saveCheckIn validation', () => {
  it('rejects a check-in with no entries', async () => {
    const db = createMemoryDb();
    await expect(saveCheckIn(db, input({ entries: [] }))).rejects.toBeInstanceOf(CheckInValidationError);
    expect(db.tables.checkIns).toHaveLength(0);
  });

  it('rejects a check-in with 4 entries', async () => {
    const db = createMemoryDb();
    const four = [entry('joy'), entry('sad'), entry('fear'), entry('anger')];
    await expect(saveCheckIn(db, input({ entries: four }))).rejects.toBeInstanceOf(CheckInValidationError);
    expect(db.tables.checkIns).toHaveLength(0);
    expect(db.tables.entries).toHaveLength(0);
  });

  it('accepts 3 entries', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input({ entries: [entry('joy'), entry('sad'), entry('fear')] }));
    expect(saved.entries).toHaveLength(3);
  });

  it('rejects an entry with an empty id and an unknown direction', async () => {
    const db = createMemoryDb();
    await expect(
      saveCheckIn(db, input({ entries: [{ coreId: 'joy', nuanceId: ' ', symptomId: 'x' }] })),
    ).rejects.toBeInstanceOf(CheckInValidationError);
    await expect(
      saveCheckIn(db, input({ direction: 'sideways' as NewCheckIn['direction'] })),
    ).rejects.toBeInstanceOf(CheckInValidationError);
  });

  it('trims context and stores blank context as null', async () => {
    const db = createMemoryDb();
    const saved = await saveCheckIn(db, input({ who: '  Sam ', what: '   ', where: '' }));
    expect(saved).toMatchObject({ who: 'Sam', what: null, where: null });
    expect(db.tables.checkIns[0]).toMatchObject({ who: 'Sam', what: null, place: null });
  });
});

describe('round trip', () => {
  it('stores ids and context and reads them back in entry order', async () => {
    const db = createMemoryDb();
    const entries = [entry('fear', 'anxious', 'tight-chest'), entry('joy'), entry('sad', 'lonely', 'heavy')];
    const saved = await saveCheckIn(
      db,
      input({
        direction: 'outside-in',
        entries,
        who: 'Mom',
        what: 'Phone call',
        where: 'Kitchen',
        createdAt: '2026-03-03T15:05:00.000Z',
      }),
    );
    expect(saved.createdAt).toBe('2026-03-03T15:05:00.000Z');
    const all = await listAll(db);
    expect(all).toEqual([saved]);
    expect(all[0].entries).toEqual(entries);
    expect(db.tables.entries.map((e) => e.position)).toEqual([0, 1, 2]);
  });

  it('uses the clock and id generator when given', async () => {
    const db = createMemoryDb();
    let n = 0;
    const saved = await saveCheckIn(db, input(), {
      newId: () => `id-${++n}`,
      now: () => new Date('2026-01-01T00:00:00Z'),
    });
    expect(saved.id).toBe('id-1');
    expect(saved.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(db.tables.entries[0].id).toBe('id-2');
  });

  it('writes nothing when an entry insert fails inside the transaction', async () => {
    const memory = createMemoryDb();
    const failing: CheckInDb = {
      ...memory,
      runAsync: async (sql: string, params: BindValue[]) => {
        if (sql === SQL.insertEntry) throw new Error('disk full');
        return memory.runAsync(sql, params);
      },
      getAllAsync: memory.getAllAsync,
      withTransactionAsync: memory.withTransactionAsync,
    };
    await expect(saveCheckIn(failing, input())).rejects.toThrow('disk full');
    expect(await listAll(memory)).toEqual([]);
  });
});

describe('ordering and ranges', () => {
  async function seed() {
    const db = createMemoryDb();
    for (const at of [
      '2026-03-02T10:00:00.000Z',
      '2026-03-04T08:00:00.000Z',
      '2026-03-03T23:59:59.000Z',
      '2026-03-03T00:00:00.000Z',
    ]) {
      await saveCheckIn(db, input({ createdAt: at }));
    }
    return db;
  }

  it('lists everything newest first', async () => {
    const db = await seed();
    expect((await listAll(db)).map((c) => c.createdAt)).toEqual([
      '2026-03-04T08:00:00.000Z',
      '2026-03-03T23:59:59.000Z',
      '2026-03-03T00:00:00.000Z',
      '2026-03-02T10:00:00.000Z',
    ]);
  });

  it('lists a half-open range newest first', async () => {
    const db = await seed();
    const day = await listCheckIns(db, '2026-03-03T00:00:00.000Z', '2026-03-04T00:00:00.000Z');
    expect(day.map((c) => c.createdAt)).toEqual(['2026-03-03T23:59:59.000Z', '2026-03-03T00:00:00.000Z']);
  });
});

describe('deleteCheckIn', () => {
  it('removes the check-in and cascades to its entries only', async () => {
    const db = createMemoryDb();
    const a = await saveCheckIn(db, input({ entries: [entry('joy'), entry('sad')] }));
    const b = await saveCheckIn(db, input({ entries: [entry('fear')] }));
    await deleteCheckIn(db, a.id);
    expect((await listAll(db)).map((c) => c.id)).toEqual([b.id]);
    expect(db.tables.entries.map((e) => e.check_in_id)).toEqual([b.id]);
  });

  it('is a no-op for an unknown id', async () => {
    const db = createMemoryDb();
    await saveCheckIn(db, input());
    await deleteCheckIn(db, 'missing');
    expect(await listAll(db)).toHaveLength(1);
  });
});
