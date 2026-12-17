function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

export async function lightTap(): Promise<void> {
  vibrate(12);
}

export async function mediumTap(): Promise<void> {
  vibrate(25);
}

export async function heavyTap(): Promise<void> {
  vibrate(40);
}

export async function successCelebration(): Promise<void> {
  vibrate([20, 40, 30]);
}

export async function warningTap(): Promise<void> {
  vibrate([35, 30, 35]);
}
