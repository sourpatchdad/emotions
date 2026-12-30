import { Alert } from 'react-native';

export function showMessage(title: string, body: string): void {
  Alert.alert(title, body);
}

/** Asks before something that cannot be undone. `onConfirm` runs only on a yes. */
export function confirmDestructive(
  text: { title: string; body: string; cancel: string; confirm: string },
  onConfirm: () => void,
  /** Only a browser can leave a question unasked. */
  _onUnasked?: () => void,
): void {
  Alert.alert(text.title, text.body, [
    { text: text.cancel, style: 'cancel' },
    { text: text.confirm, style: 'destructive', onPress: onConfirm },
  ]);
}
