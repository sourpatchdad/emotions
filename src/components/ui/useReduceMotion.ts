import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    // A live preference change takes precedence over a late initial read.
    let acceptInitial = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      acceptInitial = false;
      setReduce(enabled);
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (acceptInitial) setReduce(enabled);
      })
      .catch(() => {
        if (acceptInitial) setReduce(true);
      });
    return () => {
      acceptInitial = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}
