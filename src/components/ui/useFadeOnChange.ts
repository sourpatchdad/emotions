import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { motion } from '../../theme';

/**
 * Opacity that fades from 0 to 1 whenever `key` changes, and holds at 1 on
 * first render. With Reduce Motion on, the content appears at once.
 * Opacity only: nothing slides or bounces.
 */
export function useFadeOnChange(key: string): Animated.Value {
  const opacity = useRef(new Animated.Value(1)).current;
  const reduce = useRef(false);
  const first = useRef(true);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) reduce.current = v;
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      reduce.current = v;
    });
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    opacity.stopAnimation();
    if (reduce.current) {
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
  }, [key, opacity]);

  return opacity;
}
