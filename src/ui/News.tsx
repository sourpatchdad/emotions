import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text, type StyleProp, type TextStyle } from 'react-native';

/** Announces on iOS what the other systems read out by themselves as it comes. Nothing for an empty text. */
export function useAnnounced(text: string, now = false) {
  useEffect(() => {
    if (Platform.OS === 'ios' && text) AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: !now });
  }, [text, now]);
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
