import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { useReduceMotion } from './useReduceMotion';
import { motion } from '../../theme';

/**
 * Opacity that fades from 0 to 1 whenever `key` changes, and holds at 1 on
 * first render. With Reduce Motion on, the content appears at once.
 * Opacity only: nothing slides or bounces.
 */
export function useFadeOnChange(key: string): Animated.Value {
  const opacity = useRef(new Animated.Value(1)).current;
  const reduce = useReduceMotion();
  const previous = useRef(key);

  useEffect(() => {
    const changed = previous.current !== key;
    previous.current = key;
    opacity.stopAnimation();
    if (reduce || !changed) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0);
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration: motion.fast,
      easing: Easing.out(Easing.exp),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [key, opacity, reduce]);

  return opacity;
}
