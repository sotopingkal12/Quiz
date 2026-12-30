export type TiltDirection = 'BENAR' | 'LEWAT';

export interface TiltSubscriptionOptions {
  baselineZ: number;
  invertTilt: boolean;
  onTrigger: (direction: TiltDirection, delta: number) => void;
  onSample?: (delta: number) => void;
}

const LOW_PASS_ALPHA = 0.25;
const TRIGGER_THRESHOLD = 4.2;
const HYSTERESIS_RESET = 1.8;
const COOLDOWN_MS = 700;

interface IOSDeviceMotionConstructor {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function getTiltPolarity(invertTilt: boolean): 1 | -1 {
  const defaultPolarity = isIOSDevice() ? -1 : 1;
  return (defaultPolarity * (invertTilt ? -1 : 1)) as 1 | -1;
}

export function isMotionSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.DeviceMotionEvent !== 'undefined';
}

/**
 * MUST be invoked strictly inside a user Start button onClick handler for iOS Safari 13+.
 */
export async function requestMotionPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!isMotionSupported()) return 'unsupported';
  const dme = window.DeviceMotionEvent as unknown as IOSDeviceMotionConstructor;
  if (typeof dme.requestPermission === 'function') {
    try {
      const result = await dme.requestPermission();
      return result === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

/**
 * Samples accelerationIncludingGravity.z for 1 second ("Siap di Dahi") to compute baselineZ.
 */
export function calibrateBaselineZ(durationMs = 1000): {
  promise: Promise<number>;
  cancel: () => void;
} {
  let done = false;
  let timerId: number | null = null;
  let listener: ((event: DeviceMotionEvent) => void) | null = null;
  const samples: number[] = [];

  const cleanup = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if (listener) {
      window.removeEventListener('devicemotion', listener);
      listener = null;
    }
  };

  let cancelFn = () => {
    done = true;
    cleanup();
  };

  const promise = new Promise<number>((resolve) => {
    if (!isMotionSupported()) {
      resolve(0);
      return;
    }

    listener = (event: DeviceMotionEvent) => {
      if (done) return;
      const z = event.accelerationIncludingGravity?.z;
      if (typeof z === 'number' && Number.isFinite(z)) {
        samples.push(z);
      }
    };

    window.addEventListener('devicemotion', listener);

    timerId = window.setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      if (samples.length === 0) {
        resolve(0);
      } else {
        const avg = samples.reduce((sum, val) => sum + val, 0) / samples.length;
        resolve(avg);
      }
    }, durationMs);

    cancelFn = () => {
      if (done) return;
      done = true;
      cleanup();
      resolve(0);
    };
  });

  return {
    promise,
    cancel: () => cancelFn(),
  };
}

/**
 * Subscribes to DeviceMotion with low-pass filter, polarity normalization, hysteresis, and cooldown.
 * Always returns an idempotent unsubscribe() function safe for React 18 StrictMode double-mount.
 */
export function subscribeTilt(options: TiltSubscriptionOptions): () => void {
  if (!isMotionSupported()) {
    return () => undefined;
  }

  const polarity = getTiltPolarity(options.invertTilt);
  let filteredZ = options.baselineZ;
  let armed = true;
  let lastTriggerAt = 0;
  let active = true;

  const handleMotion = (event: DeviceMotionEvent) => {
    if (!active) return;
    const rawZ = event.accelerationIncludingGravity?.z;
    if (typeof rawZ !== 'number' || !Number.isFinite(rawZ)) return;

    filteredZ = LOW_PASS_ALPHA * rawZ + (1 - LOW_PASS_ALPHA) * filteredZ;
    const delta = (filteredZ - options.baselineZ) * polarity;
    options.onSample?.(delta);

    const now = Date.now();
    if (!armed) {
      if (Math.abs(delta) <= HYSTERESIS_RESET && now - lastTriggerAt >= COOLDOWN_MS) {
        armed = true;
      }
      return;
    }

    if (now - lastTriggerAt < COOLDOWN_MS) return;

    if (delta >= TRIGGER_THRESHOLD) {
      armed = false;
      lastTriggerAt = now;
      options.onTrigger('BENAR', delta);
    } else if (delta <= -TRIGGER_THRESHOLD) {
      armed = false;
      lastTriggerAt = now;
      options.onTrigger('LEWAT', delta);
    }
  };

  window.addEventListener('devicemotion', handleMotion);

  return () => {
    if (!active) return;
    active = false;
    window.removeEventListener('devicemotion', handleMotion);
  };
}

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * StrictMode-safe Screen Wake Lock manager with cancelled guard and visibilitychange re-acquire.
 * Fails silently inside restricted iframes or unsupported browsers.
 */
export function acquireWakeLockController(): () => void {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  let cancelled = false;
  let sentinel: WakeLockSentinelLike | null = null;

  const requestLock = async () => {
    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (cancelled || !nav.wakeLock || document.hidden) return;
    try {
      const obtained = await nav.wakeLock.request('screen');
      if (cancelled) {
        obtained.release().catch(() => undefined);
        return;
      }
      sentinel = obtained;
    } catch {
      // Silently ignore inside restricted preview iframes or battery saver mode
    }
  };

  const handleVisibility = () => {
    if (!cancelled && !document.hidden) {
      requestLock().catch(() => undefined);
    }
  };

  requestLock().catch(() => undefined);
  document.addEventListener('visibilitychange', handleVisibility);

  return () => {
    if (cancelled) return;
    cancelled = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    if (sentinel) {
      sentinel.release().catch(() => undefined);
      sentinel = null;
    }
  };
}
