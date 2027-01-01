export type TiltDirection = 'BENAR' | 'LEWAT';

export type SensorAvailability = 'needs-permission' | 'supported' | 'unsupported';

export type SensorSource = 'motion' | 'orientation' | 'none';

export interface TiltSample {
  /** Polarity-normalized filtered delta (same scale as TRIGGER_THRESHOLD). */
  delta: number;
  /** Clamped normalized reading in [-1, 1] relative to TRIGGER_THRESHOLD. */
  normalized: number;
  /** Active hardware signal source delivering this sample. */
  source: Exclude<SensorSource, 'none'>;
  /** Whether the sensor is currently armed (false during cooldown/hysteresis). */
  armed: boolean;
}

export interface TiltSubscriptionOptions {
  baselineZ: number;
  /** Optional baseline angle (deg) used when falling back to deviceorientation. */
  baselineBeta?: number;
  invertTilt: boolean;
  onTrigger: (direction: TiltDirection, delta: number) => void;
  onSample?: (sample: number, meta?: TiltSample) => void;
  onSourceChange?: (source: SensorSource) => void;
  onOrientationChange?: (angle: number) => void;
}

export interface CalibrationResult {
  baselineZ: number;
  baselineBeta: number;
  source: SensorSource;
  sampleCount: number;
}

export const LOW_PASS_ALPHA = 0.25;
export const TRIGGER_THRESHOLD = 4.2;
export const HYSTERESIS_RESET = 1.8;
export const COOLDOWN_MS = 700;
export const DEADBAND_RATIO = 0.06;

/** Orientation fallback maps degrees to the same delta scale as acceleration z. */
export const ORIENTATION_TRIGGER_DEG = 26;
const ORIENTATION_SCALE = TRIGGER_THRESHOLD / ORIENTATION_TRIGGER_DEG;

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

/** Returns normalized screen orientation angle in {0, 90, 180, 270}. */
export function getScreenOrientationAngle(): number {
  if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
    const raw = screen.orientation.angle % 360;
    return raw < 0 ? raw + 360 : raw;
  }
  if (typeof window !== 'undefined' && typeof (window as unknown as { orientation?: number }).orientation === 'number') {
    const raw = ((window as unknown as { orientation: number }).orientation) % 360;
    return raw < 0 ? raw + 360 : raw;
  }
  return 0;
}

export function isLandscapeAngle(angle: number): boolean {
  const norm = ((angle % 360) + 360) % 360;
  return norm === 90 || norm === 270;
}

export function getTiltPolarity(invertTilt: boolean): 1 | -1 {
  const defaultPolarity = isIOSDevice() ? -1 : 1;
  return (defaultPolarity * (invertTilt ? -1 : 1)) as 1 | -1;
}

/** Pure helper: compute polarity-normalized tilt delta from raw and baseline values. */
export function computeTiltDelta(raw: number, baseline: number, polarity: 1 | -1): number {
  if (!Number.isFinite(raw) || !Number.isFinite(baseline)) return 0;
  return (raw - baseline) * polarity;
}

/** Pure helper: normalize delta to [-1, 1] relative to the trigger threshold, with small deadband. */
export function normalizeTiltRatio(delta: number, threshold = TRIGGER_THRESHOLD): number {
  if (!Number.isFinite(delta) || threshold <= 0) return 0;
  const ratio = Math.max(-1, Math.min(1, delta / threshold));
  if (Math.abs(ratio) < DEADBAND_RATIO) return 0;
  return ratio;
}

/** Trimmed mean helper to reject single-frame calibration spikes. */
function trimmedMean(samples: number[]): number {
  if (samples.length === 0) return 0;
  if (samples.length < 5) {
    return samples.reduce((s, v) => s + v, 0) / samples.length;
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const trim = Math.floor(sorted.length * 0.15);
  const sliced = sorted.slice(trim, sorted.length - trim);
  return sliced.reduce((s, v) => s + v, 0) / sliced.length;
}

/** Extract the relevant forehead pitch axis from DeviceOrientationEvent based on screen angle. */
function readOrientationAxis(event: DeviceOrientationEvent, angle: number): number | null {
  if (isLandscapeAngle(angle)) {
    const gamma = event.gamma;
    if (typeof gamma !== 'number' || !Number.isFinite(gamma)) return null;
    // Flip sign on landscape-secondary (270deg) so nodding down keeps consistent polarity
    return angle === 270 ? -gamma : gamma;
  }
  const beta = event.beta;
  if (typeof beta !== 'number' || !Number.isFinite(beta)) return null;
  return angle === 180 ? -beta : beta;
}

export interface TiltGateState {
  armed: boolean;
  lastTriggerAt: number;
}

export interface TiltGateResult {
  nextState: TiltGateState;
  triggered: TiltDirection | null;
}

/** Pure state machine step for hysteresis + cooldown gating. */
export function evaluateTiltStep(
  state: TiltGateState,
  delta: number,
  nowMs: number,
  threshold = TRIGGER_THRESHOLD,
  resetThreshold = HYSTERESIS_RESET,
  cooldownMs = COOLDOWN_MS
): TiltGateResult {
  if (!state.armed) {
    if (Math.abs(delta) <= resetThreshold && nowMs - state.lastTriggerAt >= cooldownMs) {
      return { nextState: { armed: true, lastTriggerAt: state.lastTriggerAt }, triggered: null };
    }
    return { nextState: state, triggered: null };
  }

  if (nowMs - state.lastTriggerAt < cooldownMs) {
    return { nextState: state, triggered: null };
  }

  if (delta >= threshold) {
    return { nextState: { armed: false, lastTriggerAt: nowMs }, triggered: 'BENAR' };
  }

  if (delta <= -threshold) {
    return { nextState: { armed: false, lastTriggerAt: nowMs }, triggered: 'LEWAT' };
  }

  return { nextState: state, triggered: null };
}

export function isMotionSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.DeviceMotionEvent !== 'undefined';
}

export function isOrientationSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.DeviceOrientationEvent !== 'undefined';
}

export function getSensorAvailability(): SensorAvailability {
  if (!isMotionSupported() && !isOrientationSupported()) {
    return 'unsupported';
  }
  const dme = (typeof window !== 'undefined'
    ? (window.DeviceMotionEvent as unknown as IOSDeviceMotionConstructor | undefined)
    : undefined);
  const doe = (typeof window !== 'undefined'
    ? (window.DeviceOrientationEvent as unknown as IOSDeviceMotionConstructor | undefined)
    : undefined);
  if (typeof dme?.requestPermission === 'function' || typeof doe?.requestPermission === 'function') {
    return 'needs-permission';
  }
  return 'supported';
}

/**
 * MUST be invoked strictly inside a user button onClick handler for iOS Safari 13+.
 */
export async function requestMotionPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!isMotionSupported() && !isOrientationSupported()) return 'unsupported';

  const dme = window.DeviceMotionEvent as unknown as IOSDeviceMotionConstructor | undefined;
  const doe = window.DeviceOrientationEvent as unknown as IOSDeviceMotionConstructor | undefined;

  let requested = false;
  let granted = false;

  if (dme && typeof dme.requestPermission === 'function') {
    requested = true;
    try {
      const res = await dme.requestPermission();
      if (res === 'granted') granted = true;
    } catch {
      // Fallback to checking orientation permission below
    }
  }

  if (!granted && doe && typeof doe.requestPermission === 'function') {
    requested = true;
    try {
      const res = await doe.requestPermission();
      if (res === 'granted') granted = true;
    } catch {
      // Ignored
    }
  }

  if (!requested) return 'granted';
  return granted ? 'granted' : 'denied';
}

/**
 * Samples accelerationIncludingGravity.z (and orientation pitch fallback)
 * for 1 second ("Siap di Dahi") to compute outlier-filtered neutral baseline.
 */
export function calibrateBaseline(durationMs = 1000): {
  promise: Promise<CalibrationResult>;
  cancel: () => void;
} {
  let done = false;
  let timerId: number | null = null;
  let motionListener: ((event: DeviceMotionEvent) => void) | null = null;
  let orientListener: ((event: DeviceOrientationEvent) => void) | null = null;
  const zSamples: number[] = [];
  const orientSamples: number[] = [];

  const cleanup = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if (motionListener) {
      window.removeEventListener('devicemotion', motionListener);
      motionListener = null;
    }
    if (orientListener) {
      window.removeEventListener('deviceorientation', orientListener);
      orientListener = null;
    }
  };

  let cancelFn = () => {
    done = true;
    cleanup();
  };

  const promise = new Promise<CalibrationResult>((resolve) => {
    if (!isMotionSupported() && !isOrientationSupported()) {
      resolve({ baselineZ: 0, baselineBeta: 0, source: 'none', sampleCount: 0 });
      return;
    }

    if (isMotionSupported()) {
      motionListener = (event: DeviceMotionEvent) => {
        if (done) return;
        const z = event.accelerationIncludingGravity?.z;
        if (typeof z === 'number' && Number.isFinite(z)) {
          zSamples.push(z);
        }
      };
      window.addEventListener('devicemotion', motionListener);
    }

    if (isOrientationSupported()) {
      orientListener = (event: DeviceOrientationEvent) => {
        if (done) return;
        const axis = readOrientationAxis(event, getScreenOrientationAngle());
        if (axis !== null) {
          orientSamples.push(axis);
        }
      };
      window.addEventListener('deviceorientation', orientListener);
    }

    timerId = window.setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      const baselineZ = trimmedMean(zSamples);
      const baselineBeta = trimmedMean(orientSamples);
      const hasRealMotion = zSamples.length >= 2 && zSamples.some((v) => Math.abs(v) > 0.01);
      const source: SensorSource = hasRealMotion
        ? 'motion'
        : orientSamples.length > 0
          ? 'orientation'
          : zSamples.length > 0
            ? 'motion'
            : 'none';
      const sampleCount = source === 'motion' ? zSamples.length : orientSamples.length;
      resolve({ baselineZ, baselineBeta, source, sampleCount });
    }, durationMs);

    cancelFn = () => {
      if (done) return;
      done = true;
      cleanup();
      resolve({ baselineZ: 0, baselineBeta: 0, source: 'none', sampleCount: 0 });
    };
  });

  return {
    promise,
    cancel: () => cancelFn(),
  };
}

/** Backwards-compatible wrapper returning only baselineZ. */
export function calibrateBaselineZ(durationMs = 1000): {
  promise: Promise<number>;
  cancel: () => void;
} {
  const cal = calibrateBaseline(durationMs);
  return {
    promise: cal.promise.then((res) => res.baselineZ),
    cancel: cal.cancel,
  };
}

/**
 * Subscribes to DeviceMotion (with orientation-aware DeviceOrientation fallback)
 * with dt-normalized low-pass filter, deadband, rotation re-baselining, visibility guard,
 * hysteresis, and cooldown. Always returns an idempotent unsubscribe().
 */
export function subscribeTilt(options: TiltSubscriptionOptions): () => void {
  if (!isMotionSupported() && !isOrientationSupported()) {
    options.onSourceChange?.('none');
    return () => undefined;
  }

  const polarity = getTiltPolarity(options.invertTilt);
  let baselineZ = options.baselineZ;
  let hasZBaseline = Number.isFinite(options.baselineZ);
  let baselineOrient = typeof options.baselineBeta === 'number' && Number.isFinite(options.baselineBeta)
    ? options.baselineBeta
    : 0;
  let hasOrientBaseline = typeof options.baselineBeta === 'number' && Number.isFinite(options.baselineBeta);
  let filteredZ = baselineZ;
  let filteredOrient = baselineOrient;
  let gate: TiltGateState = { armed: true, lastTriggerAt: 0 };
  let active = true;
  let activeSource: SensorSource = 'none';
  let motionNonZeroCount = 0;
  let sawMotionSample = false;
  let lastMotionTs = 0;
  let lastOrientTs = 0;
  let currentAngle = getScreenOrientationAngle();

  const computeAlpha = (nowTs: number, prevTs: number): number => {
    if (prevTs <= 0) return LOW_PASS_ALPHA;
    const dt = Math.max(8, Math.min(100, nowTs - prevTs));
    // Normalize relative to 60Hz (~16.67ms) where LOW_PASS_ALPHA = 0.25
    const tau = 58;
    return 1 - Math.exp(-dt / tau);
  };

  const resetOnContextShift = () => {
    currentAngle = getScreenOrientationAngle();
    hasZBaseline = false;
    hasOrientBaseline = false;
    gate = { armed: false, lastTriggerAt: Date.now() };
    options.onOrientationChange?.(currentAngle);
  };

  const emitDelta = (delta: number, source: Exclude<SensorSource, 'none'>) => {
    if (!active || (typeof document !== 'undefined' && document.hidden)) return;
    if (activeSource !== source) {
      activeSource = source;
      options.onSourceChange?.(source);
    }

    const now = Date.now();
    const result = evaluateTiltStep(gate, delta, now);
    gate = result.nextState;

    const sampleMeta: TiltSample = {
      delta,
      normalized: normalizeTiltRatio(delta),
      source,
      armed: gate.armed,
    };
    options.onSample?.(delta, sampleMeta);

    if (result.triggered) {
      options.onTrigger(result.triggered, delta);
    }
  };

  const handleMotion = (event: DeviceMotionEvent) => {
    if (!active || (typeof document !== 'undefined' && document.hidden)) return;
    const rawZ = event.accelerationIncludingGravity?.z;
    if (typeof rawZ !== 'number' || !Number.isFinite(rawZ)) return;

    if (Math.abs(rawZ) > 0.01) {
      motionNonZeroCount += 1;
    }
    if (motionNonZeroCount >= 2) {
      sawMotionSample = true;
    } else if (!sawMotionSample && activeSource === 'orientation') {
      return;
    }

    const nowTs = performance.now();
    if (!hasZBaseline) {
      baselineZ = rawZ;
      filteredZ = rawZ;
      hasZBaseline = true;
      lastMotionTs = nowTs;
      return;
    }

    const alpha = computeAlpha(nowTs, lastMotionTs);
    lastMotionTs = nowTs;
    filteredZ = alpha * rawZ + (1 - alpha) * filteredZ;
    const delta = computeTiltDelta(filteredZ, baselineZ, polarity);
    emitDelta(delta, 'motion');
  };

  const handleOrientation = (event: DeviceOrientationEvent) => {
    if (!active || sawMotionSample || (typeof document !== 'undefined' && document.hidden)) return;
    const rawAxis = readOrientationAxis(event, currentAngle);
    if (rawAxis === null) return;

    const nowTs = performance.now();
    if (!hasOrientBaseline) {
      hasOrientBaseline = true;
      baselineOrient = rawAxis;
      filteredOrient = rawAxis;
      lastOrientTs = nowTs;
      return;
    }

    const alpha = computeAlpha(nowTs, lastOrientTs);
    lastOrientTs = nowTs;
    filteredOrient = alpha * rawAxis + (1 - alpha) * filteredOrient;
    const rawDeltaDeg = computeTiltDelta(filteredOrient, baselineOrient, polarity);
    emitDelta(rawDeltaDeg * ORIENTATION_SCALE, 'orientation');
  };

  const handleVisibility = () => {
    if (typeof document !== 'undefined' && !document.hidden) {
      resetOnContextShift();
    }
  };

  if (isMotionSupported()) {
    window.addEventListener('devicemotion', handleMotion);
  }
  if (isOrientationSupported()) {
    window.addEventListener('deviceorientation', handleOrientation);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }
  const screenOri = typeof screen !== 'undefined' ? screen.orientation : undefined;
  if (screenOri && typeof screenOri.addEventListener === 'function') {
    screenOri.addEventListener('change', resetOnContextShift);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('orientationchange', resetOnContextShift);
  }

  return () => {
    if (!active) return;
    active = false;
    if (isMotionSupported()) {
      window.removeEventListener('devicemotion', handleMotion);
    }
    if (isOrientationSupported()) {
      window.removeEventListener('deviceorientation', handleOrientation);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    if (screenOri && typeof screenOri.removeEventListener === 'function') {
      screenOri.removeEventListener('change', resetOnContextShift);
    } else if (typeof window !== 'undefined') {
      window.removeEventListener('orientationchange', resetOnContextShift);
    }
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
