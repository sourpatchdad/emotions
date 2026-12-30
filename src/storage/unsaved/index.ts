import { readSetting, writeSetting } from '../../settings/store';
import type { Unsaved } from './contract';

const key = (name: string) => `unsaved.${name}`;

/** A phone runs one copy of the app, so there is no other tab to look out for. */
export const unsaved: Unsaved = {
  read: (name) => readSetting(key(name)) || null,
  keep: (name, text) => void writeSetting(key(name), text),
  find: async () => null,
  forget: (name) => void (readSetting(key(name)) && writeSetting(key(name), '')),
};
