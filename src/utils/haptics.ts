// Haptic feedback utility for mobile touch devices
export type HapticPattern = 'light' | 'medium' | 'heavy' | 'success' | 'double' | 'heartbeat';

export const triggerHaptic = (pattern: HapticPattern = 'light') => {
  if (typeof window === 'undefined' || !('vibrate' in navigator)) {
    return;
  }

  try {
    switch (pattern) {
      case 'light':
        navigator.vibrate(10);
        break;
      case 'medium':
        navigator.vibrate(25);
        break;
      case 'heavy':
        navigator.vibrate(45);
        break;
      case 'success':
        navigator.vibrate([15, 30, 20]);
        break;
      case 'double':
        navigator.vibrate([10, 40, 10]);
        break;
      case 'heartbeat':
        navigator.vibrate([20, 50, 20, 50, 40]);
        break;
      default:
        navigator.vibrate(15);
    }
  } catch {
    // Ignore browser restriction errors on user interaction policies
  }
};
