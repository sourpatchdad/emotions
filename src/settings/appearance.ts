import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import { readSetting, writeSetting } from './store';

export const APPEARANCE_CHOICES = ['device', 'light', 'dark'] as const;
export type AppearanceChoice = (typeof APPEARANCE_CHOICES)[number];

const KEY = 'settings.appearance';
const listeners = new Set<() => void>();
const saved = readSetting(KEY);
let choice: AppearanceChoice = (APPEARANCE_CHOICES as readonly (string | null)[]).includes(saved) ? (saved as AppearanceChoice) : 'device';

/** The keyboard, the questions and the pages that belong to iOS follow the choice too, and not only what the app draws. */
function tellPhone() {
  if (Platform.OS === 'ios') Appearance.setColorScheme(choice === 'device' ? 'auto' : choice);
}
if (choice !== 'device') tellPhone();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function setAppearance(next: AppearanceChoice): void {
  choice = next;
  writeSetting(KEY, next);
  tellPhone();
  listeners.forEach((l) => l());
}

export const useAppearance = (): AppearanceChoice => useSyncExternalStore(subscribe, () => choice, () => choice);

/** Light or dark, as the person chose here or on their device. */
export function useScheme(): 'light' | 'dark' {
  const device = useColorScheme();
  const here = useAppearance();
  return here === 'device' ? (device === 'dark' ? 'dark' : 'light') : here;
}
