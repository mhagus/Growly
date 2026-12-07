import { Alert, Platform } from 'react-native';

export interface ConfirmActionOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Cross-platform confirmation dialog.
 * Uses `window.confirm` on Web desktop/browser (where `Alert.alert` button callbacks
 * are often ignored by React Native Web) and `Alert.alert` on iOS/Android.
 */
export function confirmAction({
  title,
  message,
  confirmText = 'Lanjutkan',
  cancelText = 'Batal',
  destructive = false,
  onConfirm,
}: ConfirmActionOptions): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const confirmed = window.confirm(`${title}\n\n${message}`);
      if (confirmed) {
        void onConfirm();
      }
    }
    return;
  }

  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: () => {
        void onConfirm();
      },
    },
  ]);
}
