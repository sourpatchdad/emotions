import { applyUpdate, byNewest, normalizeCheckIn, replacesNewer, type CheckIn } from '../../domain/checkIn';
import { CheckInChangedError, CheckInNotFoundError, StorageBlockedError, StorageUnreadableError, type CheckInStore } from '../store';
import { EARLIER_KEY, forgetEarlier, readEarlier } from './earlierStorage';

export const DATABASE_NAME = 'feelings-wheel';
const VERSION = 1;
const CHECK_INS = 'checkIns';
const META = 'meta';
/**
 * What was moved out of localStorage: each id with a fingerprint of every form of the check-in taken in
 * so far, or OURS once it was changed or deleted here. It tells a change made in a tab still running the
 * earlier version from the same old text seen again, or an older one put back.
 */
const MOVED = 'moved-from-local-storage';
const OURS = '';
type Moved = Record<string, string>;

/** Whether the old text says nothing new about this check-in. */
const isKnown = (moved: Moved, id: string, print: string) => moved[id] === OURS || !!moved[id]?.split(' ').includes(print);

/** Short, so what was moved does not leave its words in a second place. */
function fingerprint(checkIn: CheckIn): string {
  const text = JSON.stringify(checkIn);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
  }
  return `${text.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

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

function open(factory: IDBFactory | undefined, closed: () => void): Promise<IDBDatabase> {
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
      // A newer version of the app in another tab gets to upgrade.
      request.result.onversionchange = () => {
        request.result.close();
        closed();
      };
      // A phone's browser can drop the connection of a page that was in the background.
      request.result.onclose = closed;
      resolve(request.result);
    };
    request.onerror = () => reject(new StorageBlockedError(request.error));
  });
}

export async function openIndexedDbStore(options: Options): Promise<CheckInStore> {
  const { earlier, channel, newId, now = () => new Date(), saved } = options;
  let db: IDBDatabase | null = null;

  /** Starts a transaction, on a new connection when the last one is gone. */
  async function begin(stores: string[], mode: IDBTransactionMode): Promise<IDBTransaction> {
    for (let again = false; ; again = true) {
      db ??= await open(options.factory, () => (db = null));
      try {
        // `strict` waits for the disk before saying it is saved, where the browser offers it.
        return db.transaction(stores, mode, { durability: 'strict' });
      } catch (e) {
        db = null;
        if (again || (e as Error)?.name !== 'InvalidStateError') throw e;
      }
    }
  }

  /**
   * Runs one change. It resolves when the browser has finished the whole transaction, and an error
   * anywhere undoes all of it.
   */
  async function change<T>(work: (checkIns: IDBObjectStore, meta: IDBObjectStore) => Promise<T>): Promise<T> {
    const tx = await begin([CHECK_INS, META], 'readwrite');
    return new Promise((resolve, reject) => {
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

  const list = async () => {
    const tx = await begin([CHECK_INS], 'readonly');
    return (await settled(tx.objectStore(CHECK_INS).getAll() as IDBRequest<CheckIn[]>)).sort(byNewest);
  };

  const movedIn = async (meta: IDBObjectStore) => ((await settled(meta.get(MOVED))) as Moved | undefined) ?? {};

  /** From here on the old text has no say over this check-in, whatever a tab with the earlier version does. */
  async function claim(meta: IDBObjectStore, id: string) {
    const moved = await movedIn(meta);
    if (moved[id] !== OURS) await settled(meta.put({ ...moved, [id]: OURS }, MOVED));
  }

  /** The old text as it was last taken in. */
  let seen: string | null = null;

  /**
   * Moves what an earlier version kept in localStorage. Safe to run every time and in two tabs at
   * once: it is one transaction, and a check-in changed or deleted here is never touched again. The
   * old text is only read. A tab still running the earlier version can go on adding and changing
   * there; that is picked up when the app opens and before anything is changed here.
   *
   * It never deletes. A check-in missing from the old text may have been deleted in such a tab, or the
   * text may be incomplete, and nothing in it tells which. One that shows again can be deleted here.
   *
   * Resolves to whether anything here changed.
   */
  async function moveEarlier(storage: Storage): Promise<boolean> {
    const raw = storage.getItem(EARLIER_KEY);
    const before = await movedIn((await begin([META], 'readonly')).objectStore(META));
    const read = () => readEarlier(storage)?.map((checkIn) => ({ checkIn, id: checkIn.id, print: fingerprint(checkIn) }));
    let first;
    try {
      first = read();
    } catch (e) {
      // Everything it held may already be here. Then the old text no longer matters.
      if (Object.keys(before).length > 0 || (await list()).length > 0) return false;
      throw e;
    }
    const news = !!first && !first.every(({ id, print }) => isKnown(before, id, print));
    if (first && news) {
      const added = await change(async (checkIns, meta) => {
        const moved = await movedIn(meta);
        const fresh: string[] = [];
        // Read again: another tab may have added to it, and moved that too, since the first look.
        for (const { checkIn, id, print } of read() ?? first) {
          if (isKnown(moved, id, print)) continue;
          const here = (await settled(checkIns.get(id))) as CheckIn | undefined;
          if (moved[id] === undefined && here) {
            // One that got here another way, such as from a saved copy, keeps its own words.
            moved[id] = OURS;
            continue;
          }
          // The earlier version saved no check-in without a feeling, so a row that lost them is damaged.
          const damaged = checkIn.entries.length === 0 && !!here && here.entries.length > 0;
          if (!damaged) await settled(checkIns.put(checkIn));
          if (moved[id] === undefined) fresh.push(id);
          moved[id] = moved[id] ? `${moved[id]} ${print}` : print;
        }
        await settled(meta.put(moved, MOVED));
        return fresh;
      });
      // Read back what was just written before anyone relies on it.
      const here = new Set((await list()).map((c) => c.id));
      if (added.some((id) => !here.has(id))) throw new StorageUnreadableError();
    }
    seen = raw;
    return news;
  }

  /** Whoever shows the list in this tab. */
  const watching = new Set<() => void>();

  /** Takes in what a tab with the earlier version did since, so a change here lands on its newest words. */
  async function catchUp() {
    try {
      if (earlier && earlier.getItem(EARLIER_KEY) !== seen && (await moveEarlier(earlier))) watching.forEach((changed) => changed());
    } catch (e) {
      // Old text that became unreadable is no reason to refuse a change here.
      if (!(e instanceof StorageUnreadableError)) throw e;
    }
  }

  try {
    if (earlier) await moveEarlier(earlier);
    else await begin([META], 'readonly');
  } catch (e) {
    if (e instanceof StorageBlockedError && earlier?.getItem(EARLIER_KEY)) throw new StorageBlockedError(e, true);
    throw e;
  }

  const tell = () => channel?.postMessage('changed');

  return {
    list,
    catchUp,
    async save(input) {
      const checkIn = normalizeCheckIn(input, newId(), now());
      await change((checkIns) => settled(checkIns.add(checkIn)));
      saved?.();
      tell();
      return checkIn;
    },
    async update(id, changes, seen) {
      await catchUp();
      const next = await change(async (checkIns, meta) => {
        const before = (await settled(checkIns.get(id))) as CheckIn | undefined;
        if (!before) throw new CheckInNotFoundError(id);
        if (seen && replacesNewer(before, seen, changes)) throw new CheckInChangedError(id);
        const after = applyUpdate(before, changes);
        await settled(checkIns.put(after));
        await claim(meta, id);
        return after;
      });
      forgetEarlier(earlier, id);
      tell();
      return next;
    },
    async remove(id) {
      await change(async (checkIns, meta) => {
        await settled(checkIns.delete(id));
        await claim(meta, id);
      });
      forgetEarlier(earlier, id);
      tell();
    },
    async restore(copy) {
      await catchUp();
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
      watching.add(changed);
      channel?.addEventListener('message', changed);
      return () => {
        watching.delete(changed);
        channel?.removeEventListener('message', changed);
      };
    },
  };
}
