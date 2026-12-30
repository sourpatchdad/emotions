// react-native-web's Alert does nothing, so the web build asks through the browser.

export function showMessage(title: string, body: string): void {
  globalThis.alert(`${title}\n\n${body}`);
}

/** No one reads and answers a question faster than this, in milliseconds. */
const UNSEEN = 50;

/**
 * Asks before something that cannot be undone. A browser can be told to stop showing a site's questions, and
 * then says no at once. `onUnasked` is for a question that has to have a way out even so.
 */
export function confirmDestructive(
  text: { title: string; body: string; cancel: string; confirm: string },
  onConfirm: () => void,
  onUnasked?: () => void,
): void {
  const asked = performance.now();
  if (globalThis.confirm(`${text.title}\n\n${text.body}`)) onConfirm();
  else if (performance.now() - asked < UNSEEN) onUnasked?.();
}
