import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * The last answer, so a page that opens later starts with it. A web page that changed its mind while it
 * was opening would never be announced as open. A browser can answer at once; a phone cannot.
 */
let known = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

export function useReduceMotion(): boolean {
  const [reduce, setState] = useState(known);
  useEffect(() => {
    // A live preference change takes precedence over a late initial read.
    let acceptInitial = true;
    const setReduce = (enabled: boolean) => {
      known = enabled;
      setState(enabled);
    };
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
