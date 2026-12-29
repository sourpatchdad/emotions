import React, { useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { closeTop } from './topEdge';

/** Hands every screen and sheet the safe area, drawn close under an iPhone's camera. */
export function SafeEdges({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const edges = useMemo(() => (Platform.OS === 'ios' ? { ...insets, top: closeTop(insets.top) } : insets), [insets]);
  return <SafeAreaInsetsContext.Provider value={edges}>{children}</SafeAreaInsetsContext.Provider>;
}
