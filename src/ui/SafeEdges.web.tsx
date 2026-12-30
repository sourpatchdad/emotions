import React, { useMemo, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { topEdge } from './topEdge';

/** Hands every screen and sheet the safe area, with a top edge an iPhone forgot to report. */
export function SafeEdges({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const top = topEdge(insets.top, {
    userAgent: navigator.userAgent,
    standalone:
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches === true,
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
    windowWidth: width,
    windowHeight: height,
  });
  const edges = useMemo(() => ({ ...insets, top }), [insets, top]);
  return <SafeAreaInsetsContext.Provider value={edges}>{children}</SafeAreaInsetsContext.Provider>;
}
