import React, { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, View, useWindowDimensions, type KeyboardEvent, type ViewProps } from 'react-native';

type Props = ViewProps & {
  /** How much of the lower edge may go under the keyboard: the room a footer keeps for the home indicator. */
  under: number;
};

/**
 * Keeps a page that reaches the lower edge of an iPhone's screen above the keyboard. React Native's own view works the
 * room out only when the keyboard moves. Here a footer that comes or goes while someone writes counts at once.
 */
export function AboveKeyboard({ under, style, ...rest }: Props) {
  const screen = useWindowDimensions().height;
  /** Where the keyboard begins, from the top of the screen. */
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    const move = (event: KeyboardEvent, to: number | null) => {
      const duration = Math.max(event.duration, 10);
      LayoutAnimation.configureNext({ duration, update: { duration, type: LayoutAnimation.Types.keyboard } });
      setTop(to);
    };
    const subscriptions = [
      // With Prefer Cross-Fade Transitions iOS calls a keyboard that leaves one at the very top of the screen.
      Keyboard.addListener('keyboardWillShow', (e) => move(e, e.endCoordinates.screenY || null)),
      Keyboard.addListener('keyboardWillHide', (e) => move(e, null)),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);
  return <View {...rest} style={[style, { paddingBottom: top === null ? 0 : Math.max(0, screen - top - under) }]} />;
}
