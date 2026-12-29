import React from 'react';
import { Pressable, View, type PressableProps } from 'react-native';
import { reachOf, webState } from './tapWeb';

/** react-native-web leaves out `hitSlop` and `accessibilityState`, so both are added here. */
export function Tap({ hitSlop, accessibilityState, children, ...rest }: PressableProps) {
  const reach = reachOf(hitSlop);
  return (
    <Pressable {...rest} {...webState(rest.accessibilityRole, accessibilityState)}>
      {/* Clear, and a little larger than what is drawn. A tap on it is a tap on the control. */}
      {reach ? <View style={[{ position: 'absolute' }, reach]} /> : null}
      {children as React.ReactNode}
    </Pressable>
  );
}
