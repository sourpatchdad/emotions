// react-native-web's Alert does nothing, so the web build asks through the browser.

export function showMessage(title: string, body: string): void {
  globalThis.alert(`${title}\n\n${body}`);
}

export function confirmDestructive(
  text: { title: string; body: string; cancel: string; confirm: string },
  onConfirm: () => void,
): void {
  if (globalThis.confirm(`${text.title}\n\n${text.body}`)) onConfirm();
}
