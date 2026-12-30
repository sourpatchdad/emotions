import { applyUpdate, byNewest, normalizeCheckIn, replacesNewer, type CheckIn } from '../../src/domain/checkIn';
import { CheckInChangedError, CheckInNotFoundError, type CheckInStore } from '../../src/storage/store';

/** A store for screen tests. The real ones have their own tests in stores.test.ts. */
export function memoryStore(start: readonly CheckIn[] = []): CheckInStore & { all: Map<string, CheckIn> } {
  const all = new Map(start.map((c) => [c.id, c]));
  let n = 0;
  return {
    all,
    list: async () => [...all.values()].sort(byNewest),
    async save(input) {
      const saved = normalizeCheckIn(input, `new-${++n}`, new Date());
      all.set(saved.id, saved);
      return saved;
    },
    async update(id, changes, seen) {
      const before = all.get(id);
      if (!before) throw new CheckInNotFoundError(id);
      if (seen && replacesNewer(before, seen, changes)) throw new CheckInChangedError(id);
      const next = applyUpdate(before, changes);
      all.set(id, next);
      return next;
    },
    remove: async (id) => void all.delete(id),
    async restore(copy) {
      const missing = copy.filter((c) => !all.has(c.id));
      for (const c of missing) all.set(c.id, c);
      return missing.length;
    },
  };
}
