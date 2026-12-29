import React, { useMemo, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { closeTop, topEdge } from './topEdge';

/**
 * Hands every screen and sheet the safe area, with a top edge an iPhone forgot to report, drawn
 * close under its camera.
 */
export function SafeEdges({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reported = topEdge(insets.top, {
    userAgent: navigator.userAgent,
    standalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    screenHeight: window.screen.height,
    windowWidth: width,
    windowHeight: height,
  });
  const top = /iPhone/.test(navigator.userAgent) ? closeTop(reported) : reported;
  const edges = useMemo(() => ({ ...insets, top }), [insets, top]);
  return <SafeAreaInsetsContext.Provider value={edges}>{children}</SafeAreaInsetsContext.Provider>;
}
