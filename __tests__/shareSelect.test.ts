import { between, narrow, tallies } from '../src/features/sharing/select';
import { formatCheckInsForShare } from '../src/features/sharing/formatCheckIns';
import { createMemoryDb } from '../src/storage/memoryDb';
import { listAll, saveCheckIn, updateCheckIn } from '../src/storage/repository';
import { parseBackup, serializeBackup } from '../src/features/backup/backupFile';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';
import type { CheckIn } from '../src/storage/types';

const entry = (path: string) => {
  const [core, nuance] = path.split('.');
  return { coreId: core, nuanceId: `${core}.${nuance}`, symptomId: path };
};
const at = (id: string, day: number, paths: string[], more: Partial<CheckIn> = {}): CheckIn => ({
  id, createdAt: new Date(2026, 11, day, 23, 30).toISOString(), direction: 'inside-out',
  entries: paths.map(entry), who: null, what: null, where: null, ...more,
});
const LIST = [
  at('c', 20, ['fear.worried.clenched-jaw']),
  at('b', 10, ['joy.excited.racing-heart', 'anger.frustrated.clenched-jaw'], { starred: true }),
  at('a', 1, ['joy.excited.racing-heart']),
];
const ids = (list: CheckIn[]) => list.map((c) => c.id);

it('keeps both ends of a range, by local day', () => {
  expect(ids(between(LIST, '2026-12-01', '2026-12-10'))).toEqual(['b', 'a']);
  expect(between(LIST, '2026-12-11', '2026-12-19')).toEqual([]);
});

it('leaves a feeling that was not chosen out of what is shared', () => {
  const joy = narrow(LIST, ['joy'], false);
  expect(ids(joy)).toEqual(['b', 'a']);
  expect(joy[0].entries.map((e) => e.coreId)).toEqual(['joy']);
  expect(ids(narrow(LIST, [], true))).toEqual(['b']);
  expect(narrow(LIST, ['fear'], true)).toEqual([]);
});

it('counts one body signal once, whichever feeling it came with', () => {
  const { feelings, signals } = tallies(LIST);
  expect(feelings[0]).toEqual({ id: 'joy.excited', count: 2 });
  expect(signals.map((s) => s.count)).toEqual([2, 2]);
});

it('counts every feeling, so a summary can say how many it leaves out', () => {
  const nuances = EMOTIONS.flatMap((e) => e.children);
  const month = nuances.map((n, i) => at(`n${i}`, i + 1, [n.symptoms[0].id]));
  expect(tallies(month).feelings).toHaveLength(nuances.length);
});

it('puts the summary under the heading', () => {
  const text = formatCheckInsForShare([LIST[2]], {
    rangeLabel: 'December', summary: ['1 check-in'], lang: 'en', locale: 'en', t: (k) => k, labelFor: (id) => id,
  });
  expect(text.split('\n').slice(0, 2)).toEqual(['share.heading', '1 check-in']);
});

it('writes a Spanish range in lower case after the heading', () => {
  const text = formatCheckInsForShare([LIST[2]], {
    rangeLabel: 'Del 1 al 7 de diciembre', lang: 'es', locale: 'es', t: (k, o) => `${k} ${o?.range ?? ''}`, labelFor: (id) => id,
  });
  expect(text.split('\n')[0]).toBe('share.heading del 1 al 7 de diciembre');
});

it('keeps a star through saving, editing and a saved copy, and leaves it alone when it is not mentioned', async () => {
  const db = createMemoryDb();
  let n = 0;
  const { id: _, ...input } = LIST[0];
  const saved = await saveCheckIn(db, input, { newId: () => `x${n++}` });
  const text = { who: null, what: null, where: null };
  expect((await listAll(db))[0].starred).toBeUndefined();
  await updateCheckIn(db, saved.id, { ...text, starred: true });
  await updateCheckIn(db, saved.id, { ...text, what: 'edited' });
  const [stored] = await listAll(db);
  expect(stored).toMatchObject({ starred: true, what: 'edited' });
  expect(parseBackup(serializeBackup([stored], new Date()))).toEqual([stored]);
  await updateCheckIn(db, saved.id, { ...text, starred: false });
  expect((await listAll(db))[0].starred).toBeUndefined();
});
