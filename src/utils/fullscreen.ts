interface DocumentWithWebkitFS extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface ElementWithWebkitFS extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface ScreenOrientationWithLock {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
}

let didLockOrientation = false;

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as ElementWithWebkitFS;
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as DocumentWithWebkitFS;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function subscribeFullscreenChange(callback: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const handler = () => callback(isFullscreenActive());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}

/**
 * Attempts Fullscreen + landscape orientation lock (must run inside a user gesture).
 * Gracefully degrades on iOS Safari where orientation lock is restricted outside standalone PWA.
 */
export async function enterFullscreenLandscape(): Promise<{
  fullscreen: boolean;
  orientationLocked: boolean;
}> {
  let fullscreen = isFullscreenActive();
  let orientationLocked = false;

  if (typeof document !== 'undefined' && !fullscreen) {
    const el = document.documentElement as ElementWithWebkitFS;
    try {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
        fullscreen = true;
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
        fullscreen = true;
      }
    } catch {
      fullscreen = false;
    }
  }

  if (typeof screen !== 'undefined' && screen.orientation) {
    const ori = screen.orientation as unknown as ScreenOrientationWithLock;
    if (typeof ori.lock === 'function') {
      try {
        await ori.lock('landscape');
        orientationLocked = true;
        didLockOrientation = true;
      } catch {
        orientationLocked = false;
      }
    }
  }

  return { fullscreen, orientationLocked };
}

export async function exitFullscreenAndUnlock(): Promise<void> {
  if (
    didLockOrientation &&
    typeof screen !== 'undefined' &&
    screen.orientation &&
    typeof screen.orientation.unlock === 'function'
  ) {
    try {
      screen.orientation.unlock();
    } catch {
      // Ignore unsupported unlock
    } finally {
      didLockOrientation = false;
    }
  }

  if (typeof document === 'undefined') return;
  const doc = document as DocumentWithWebkitFS;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore exit errors
  }
}
