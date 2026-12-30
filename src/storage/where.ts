import { Platform } from 'react-native';
import { StorageBlockedError, StorageUnreadableError } from './store';

/** A web page keeps check-ins in one browser, which is not the same promise as a phone. */
export const inBrowser = Platform.OS === 'web';

/** What to say once something is stored, as a key in the locale files. */
export const savedKey = inBrowser ? 'common.savedInBrowser' : 'common.savedOnDevice';

/** What to say when check-ins cannot be kept or read, as a key in the locale files. */
export function storageProblemKey(error: Error): string {
  if (error instanceof StorageUnreadableError) return 'common.storageUnreadable';
  if (error instanceof StorageBlockedError && error.earlierHere) return 'common.storageBlockedEarlier';
  return error instanceof StorageBlockedError && inBrowser ? 'common.storageBlocked' : 'common.storageBlockedDevice';
}
