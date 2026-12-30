import { applyUpdate, byNewest, normalizeCheckIn, type CheckIn } from '../../domain/checkIn';
import { CheckInNotFoundError, StorageBlockedError, StorageUnreadableError, type CheckInStore } from '../store';
import { forgetEarlier, readEarlier } from './earlierStorage';

export const DATABASE_NAME = 'feelings-wheel';
const VERSION = 1;
const CHECK_INS = 'checkIns';
const META = 'meta';
/** Ids already moved out of localStorage, so one that was deleted since does not come back. */
const MOVED = 'moved-from-local-storage';

type Options = {
  factory: IDBFactory | undefined;
  /** The browser's localStorage, where earlier versions kept check-ins. */
  earlier: Storage | null;
  /** Tells other tabs. */
  channel: BroadcastChannel | null;
  newId: () => string;
  now?: () => Date;
  /** Called after something new is stored. */
  saved?: () => void;
};

const settled = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

function open(factory: IDBFactory | undefined): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!factory) return reject(new StorageBlockedError());
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(DATABASE_NAME, VERSION);
    } catch (e) {
      return reject(new StorageBlockedError(e));
    }
    request.onupgradeneeded = () => {
      request.result.createObjectStore(CHECK_INS, { keyPath: 'id' });
      request.result.createObjectStore(META);
    };
    request.onsuccess = () => {
      // A newer version of the app in another tab gets to upgrade. This one opens again when used.
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(new StorageBlockedError(request.error));
  });
}

export async function openIndexedDbStore(options: Options): Promise<CheckInStore> {
  const { earlier, channel, newId, now = () => new Date(), saved } = options;
  const db = await open(options.factory);

  /**
   * Runs one change. It resolves when the browser has finished the whole transaction, and an error
   * anywhere undoes all of it.
   */
  function change<T>(work: (checkIns: IDBObjectStore, meta: IDBObjectStore) => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      // `strict` waits for the disk before saying it is saved, where the browser offers it.
      const tx = db.transaction([CHECK_INS, META], 'readwrite', { durability: 'strict' });
      let result: T;
      let failure: unknown = null;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure ?? tx.error);
      work(tx.objectStore(CHECK_INS), tx.objectStore(META)).then(
        (value) => (result = value),
        (e) => {
          failure = e;
          try {
            tx.abort();
          } catch {
            reject(e); // Already aborted by the request that failed.
          }
        },
      );
    });
  }

  const list = () =>
    settled(db.transaction(CHECK_INS).objectStore(CHECK_INS).getAll() as IDBRequest<CheckIn[]>).then((all) => all.sort(byNewest));

  /**
   * Moves what an earlier version kept in localStorage. Safe to run every time and in two tabs at
   * once: one transaction, ids moved before are skipped, and a check-in already here is never
   * replaced. The old text is only read. Another tab still running the earlier version can add to
   * it later, and those are picked up the next time the app opens.
   */
  async function moveEarlier(storage: Storage) {
    const movedBefore = new Set(
      ((await settled(db.transaction(META).objectStore(META).get(MOVED))) as string[] | undefined) ?? [],
    );
    let found: CheckIn[];
    try {
      found = readEarlier(storage);
    } catch (e) {
      // Everything it held may already be here. Then the old text no longer matters.
      if (movedBefore.size > 0) return;
      throw e;
    }
    if (found.every((c) => movedBefore.has(c.id))) return;
    await change(async (checkIns, meta) => {
      const moved = new Set(((await settled(meta.get(MOVED))) as string[] | undefined) ?? []);
      for (const c of found) {
        if (!moved.has(c.id) && (await settled(checkIns.getKey(c.id))) === undefined) await settled(checkIns.add(c));
        moved.add(c.id);
      }
      await settled(meta.put([...moved], MOVED));
    });
    // Read back what was just written before anyone relies on it.
    const here = new Set((await list()).map((c) => c.id));
    if (found.some((c) => !movedBefore.has(c.id) && !here.has(c.id))) throw new StorageUnreadableError();
  }

  if (earlier) await moveEarlier(earlier);

  const tell = () => channel?.postMessage('changed');

  return {
    list,
    async save(input) {
      const checkIn = normalizeCheckIn(input, newId(), now());
      await change((checkIns) => settled(checkIns.add(checkIn)));
      saved?.();
      tell();
      return checkIn;
    },
    async update(id, changes) {
      const next = await change(async (checkIns) => {
        const before = (await settled(checkIns.get(id))) as CheckIn | undefined;
        if (!before) throw new CheckInNotFoundError(id);
        const after = applyUpdate(before, changes);
        await settled(checkIns.put(after));
        return after;
      });
      forgetEarlier(earlier, id);
      tell();
      return next;
    },
    async remove(id) {
      await change((checkIns) => settled(checkIns.delete(id)));
      forgetEarlier(earlier, id);
      tell();
    },
    async restore(copy) {
      const added = await change(async (checkIns) => {
        const here = new Set(await settled(checkIns.getAllKeys()));
        const missing = copy.filter((c) => !here.has(c.id) && here.add(c.id));
        for (const c of missing) checkIns.add(c);
        return missing.length;
      });
      if (added > 0) {
        saved?.();
        tell();
      }
      return added;
    },
    watch(changed) {
      if (!channel) return () => undefined;
      channel.addEventListener('message', changed);
      return () => channel.removeEventListener('message', changed);
    },
  };
}
