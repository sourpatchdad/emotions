import { useLayoutEffect, useRef } from 'react';
import { Platform, type LayoutChangeEvent, type View } from 'react-native';

type Box = { width: number; height: number };

/** How large something is. A browser is asked before the page is painted, so nothing finds its place a moment late. */
export function useBox(onBox: (box: Box) => void) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    const el = Platform.OS === 'web' ? (ref.current as unknown as HTMLElement | null) : null;
    if (el) onBox({ width: el.offsetWidth, height: el.offsetHeight });
  });
  return { ref, onLayout: (e: LayoutChangeEvent) => onBox({ width: Math.round(e.nativeEvent.layout.width), height: Math.round(e.nativeEvent.layout.height) }) };
}
