import type { AccessibilityState, PressableProps } from 'react-native';

/** Where a clear layer inside a control has to start for its target to pass the edges by `slop`. */
export function reachOf(slop: PressableProps['hitSlop']) {
  if (slop == null) return null;
  const { top = 0, bottom = 0, left = 0, right = 0 } =
    typeof slop === 'number' ? { top: slop, bottom: slop, left: slop, right: slop } : slop;
  return { top: -top, bottom: -bottom, left: -left, right: -right };
}

/** The state in a browser's words. A chosen tab is selected; a chosen button is pressed. */
export function webState(role: string | undefined, state: AccessibilityState | undefined): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (state?.selected != null) out[role === 'tab' ? 'aria-selected' : 'aria-pressed'] = state.selected;
  if (state?.checked != null) out['aria-checked'] = state.checked === true;
  if (state?.expanded != null) out['aria-expanded'] = state.expanded;
  if (state?.busy != null) out['aria-busy'] = state.busy;
  return out;
}
