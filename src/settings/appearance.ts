import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import { readSetting, writeSetting } from './store';

export const APPEARANCE_CHOICES = ['device', 'light', 'dark'] as const;
export type AppearanceChoice = (typeof APPEARANCE_CHOICES)[number];

const KEY = 'settings.appearance';
const listeners = new Set<() => void>();
const saved = readSetting(KEY);
let choice: AppearanceChoice = (APPEARANCE_CHOICES as readonly (string | null)[]).includes(saved) ? (saved as AppearanceChoice) : 'device';

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function setAppearance(next: AppearanceChoice): void {
  choice = next;
  writeSetting(KEY, next);
  listeners.forEach((l) => l());
}

export const useAppearance = (): AppearanceChoice => useSyncExternalStore(subscribe, () => choice, () => choice);

/** Light or dark, as the person chose here or on their device. */
export function useScheme(): 'light' | 'dark' {
  const device = useColorScheme();
  const here = useAppearance();
  return here === 'device' ? (device === 'dark' ? 'dark' : 'light') : here;
}
