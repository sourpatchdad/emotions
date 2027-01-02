import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Platform, Text, type StyleProp, type TextStyle } from 'react-native';

/** Announces on iOS what the other systems read out by themselves as it comes. Nothing for an empty text. */
export function useAnnounced(text: string, now = false) {
  useEffect(() => {
    if (Platform.OS === 'ios' && text) AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: !now });
  }, [text, now]);
}

/** VoiceOver goes back to where it was once a page has gone, and would stop what is being said. */
const BACK = 600;

/**
 * For news that comes as a page closes. On iOS it is said after the page has gone and VoiceOver is back on the one under it: give `gone`
 * to the page. Elsewhere, and with no page open, it is said at once.
 */
export function useSaidOnceGone() {
  const waiting = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useMemo(() => {
    const gone = () => {
      const text = waiting.current;
      waiting.current = '';
      if (!text) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => AccessibilityInfo.announceForAccessibility(text), BACK);
    };
    const say = (text: string, closing: boolean) => {
      if (!closing || Platform.OS !== 'ios') return AccessibilityInfo.announceForAccessibility(text);
      waiting.current = text;
      // In case iOS never says the page is gone.
      clearTimeout(timer.current);
      timer.current = setTimeout(gone, 900);
    };
    return { say, gone };
  }, []);
}

/**
 * A line that says something happened or went wrong. Android and a browser read it out as it comes. iOS has no such
 * thing for a text on the page, so there the line is announced.
 */
export function News({ children, now, style }: { children: string; /** Over what is being read, for a failure. */ now?: boolean; style?: StyleProp<TextStyle> }) {
  useAnnounced(children, now);
  return (
    <Text accessibilityLiveRegion={now ? 'assertive' : 'polite'} style={style}>
      {children}
    </Text>
  );
}
