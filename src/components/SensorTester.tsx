import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Compass,
  FlipVertical2,
  RefreshCw,
  SkipForward,
  Smartphone,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  TRIGGER_THRESHOLD,
  calibrateBaseline,
  getSensorAvailability,
  requestMotionPermission,
  subscribeTilt,
  type SensorSource,
} from '../utils/sensors';

export interface SensorTesterProps {
  invertTilt: boolean;
  onToggleInvert: () => void;
  compact?: boolean;
}

type TestState = 'idle' | 'calibrating' | 'listening' | 'denied' | 'unsupported';

export const SensorTester: React.FC<SensorTesterProps> = ({
  invertTilt,
  onToggleInvert,
  compact = false,
}) => {
  const [testState, setTestState] = useState<TestState>(() => {
    const avail = getSensorAvailability();
    return avail === 'unsupported' ? 'unsupported' : 'idle';
  });
  const [source, setSource] = useState<SensorSource>('none');
  const [lastTrigger, setLastTrigger] = useState<'BENAR' | 'LEWAT' | null>(null);
  const [sampleSeen, setSampleSeen] = useState<boolean>(false);

  const markerRef = useRef<HTMLDivElement | null>(null);
  const phoneIconRef = useRef<HTMLDivElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const triggerTimerRef = useRef<number | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const calCancelRef = useRef<(() => void) | null>(null);
  const baselineRef = useRef<{ z: number; beta: number }>({ z: 0, beta: 0 });
  const sampleSeenRef = useRef<boolean>(false);

  const stopAll = () => {
    if (calCancelRef.current) {
      calCancelRef.current();
      calCancelRef.current = null;
    }
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    if (triggerTimerRef.current !== null) {
      window.clearTimeout(triggerTimerRef.current);
      triggerTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopAll();
  }, []);

  const updateMeterDom = (normalized: number, delta: number) => {
    const pct = Math.max(-1, Math.min(1, normalized));
    if (markerRef.current) {
      markerRef.current.style.transform = `translate3d(${pct * 46}%, -50%, 0)`;
    }
    if (phoneIconRef.current) {
      phoneIconRef.current.style.transform = `rotate(${pct * 28}deg)`;
    }
    if (readoutRef.current) {
      const sign = delta > 0.05 ? '+' : '';
      readoutRef.current.textContent = `${sign}${delta.toFixed(1)} / ±${TRIGGER_THRESHOLD.toFixed(1)}`;
    }
  };

  const startListening = (z: number, beta: number) => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    sampleSeenRef.current = false;
    setSampleSeen(false);
    setTestState('listening');

    unsubscribeRef.current = subscribeTilt({
      baselineZ: z,
      baselineBeta: beta,
      invertTilt,
      onSourceChange: (nextSource) => {
        setSource(nextSource);
      },
      onSample: (delta, meta) => {
        if (!sampleSeenRef.current) {
          sampleSeenRef.current = true;
          setSampleSeen(true);
        }
        updateMeterDom(meta?.normalized ?? delta / TRIGGER_THRESHOLD, delta);
      },
      onTrigger: (dir) => {
        soundEngine.play(dir === 'BENAR' ? 'correct' : 'skip');
        setLastTrigger(dir);
        if (triggerTimerRef.current !== null) {
          window.clearTimeout(triggerTimerRef.current);
        }
        triggerTimerRef.current = window.setTimeout(() => setLastTrigger(null), 900);
      },
    });
  };

  // Re-bind live subscription cleanly when user flips invertTilt while testing
  useEffect(() => {
    if (testState !== 'listening') return;
    startListening(baselineRef.current.z, baselineRef.current.beta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invertTilt]);

  const handleActivate = async () => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    stopAll();

    const perm = await requestMotionPermission();
    if (perm === 'unsupported') {
      setTestState('unsupported');
      return;
    }
    if (perm === 'denied') {
      setTestState('denied');
      return;
    }

    setTestState('calibrating');
    const cal = calibrateBaseline(900);
    calCancelRef.current = cal.cancel;
    const result = await cal.promise;
    calCancelRef.current = null;

    baselineRef.current = { z: result.baselineZ, beta: result.baselineBeta };
    setSource(result.source);
    updateMeterDom(0, 0);
    startListening(result.baselineZ, result.baselineBeta);
  };

  const handleStop = () => {
    soundEngine.play('tap');
    stopAll();
    updateMeterDom(0, 0);
    setTestState('idle');
  };

  const statusText =
    testState === 'listening'
      ? sampleSeen
        ? source === 'orientation'
          ? 'Sensor Aktif (Orientasi)'
          : 'Sensor Gerak Aktif'
        : 'Menunggu gerakan perangkat...'
      : testState === 'calibrating'
      ? 'Kalibrasi posisi netral...'
      : testState === 'denied'
      ? 'Izin sensor ditolak'
      : testState === 'unsupported'
      ? 'Tanpa sensor gerak'
      : getSensorAvailability() === 'needs-permission'
      ? 'Ketuk tombol untuk mengaktifkan sensor'
      : 'Siap diuji';

  const statusTone =
    testState === 'listening' && sampleSeen
      ? 'text-[#007354]'
      : testState === 'denied' || testState === 'unsupported'
      ? 'text-[#A34800]'
      : 'text-[#4A5568]';

  return (
    <div
      className={`rounded-2xl bg-[#F6EFE2] ${compact ? 'p-3' : 'p-4'} flex flex-col gap-3 text-left`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            ref={phoneIconRef}
            className="w-8 h-8 rounded-xl bg-white text-[#0072B2] flex items-center justify-center shrink-0 transition-transform duration-75 shadow-[0_2px_0_#CBD5E1]"
          >
            {source === 'orientation' ? (
              <Compass className="w-4 h-4" />
            ) : (
              <Smartphone className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#1A2238] leading-tight">
              Tes Sensor Miring
            </div>
            <div className={`text-[11px] font-bold leading-tight ${statusTone}`}>
              {statusText}
            </div>
          </div>
        </div>

        <span
          ref={readoutRef}
          className="text-[11px] font-extrabold text-[#4A5568] tabular-nums whitespace-nowrap shrink-0"
        >
          0.0 / ±{TRIGGER_THRESHOLD.toFixed(1)}
        </span>
      </div>

      {/* Live tilt gauge */}
      <div className="flex flex-col gap-1.5">
        <div className="relative h-9 rounded-xl bg-white overflow-hidden shadow-[inset_0_2px_0_rgba(26,34,56,0.08)]">
          {/* Left LEWAT zone */}
          <div
            className={`absolute inset-y-0 left-0 w-[26%] transition-colors ${
              lastTrigger === 'LEWAT' ? 'bg-[#E69F00]/45' : 'bg-[#E69F00]/18'
            }`}
          />
          {/* Right BENAR zone */}
          <div
            className={`absolute inset-y-0 right-0 w-[26%] transition-colors ${
              lastTrigger === 'BENAR' ? 'bg-[#009E73]/45' : 'bg-[#009E73]/18'
            }`}
          />
          {/* Center tick */}
          <div
            aria-hidden="true"
            className="absolute inset-y-1.5 left-1/2 w-[2px] -translate-x-1/2 bg-[#CBD5E1]"
          />
          {/* Moving puck wrapper spanning track width */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              ref={markerRef}
              className="w-full h-full relative transition-transform duration-75 will-change-transform"
              style={{ transform: 'translate3d(0%, -50%, 0)', top: '50%' }}
            >
              <div
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-6 rounded-md shadow-[0_2px_0_rgba(0,0,0,0.2)] transition-colors ${
                  lastTrigger === 'BENAR'
                    ? 'bg-[#009E73]'
                    : lastTrigger === 'LEWAT'
                    ? 'bg-[#E69F00]'
                    : 'bg-[#0072B2]'
                }`}
              />
            </div>
          </div>
          {/* End captions */}
          <div className="absolute inset-x-2 inset-y-0 flex items-center justify-between pointer-events-none text-[10px] font-extrabold">
            <span className="inline-flex items-center gap-0.5 text-[#8A5F00]">
              <SkipForward className="w-3 h-3" />
              LEWAT
            </span>
            <span className="inline-flex items-center gap-0.5 text-[#005E44]">
              BENAR
              <Check className="w-3 h-3" />
            </span>
          </div>
        </div>

        {lastTrigger && (
          <div
            className={`text-center text-xs font-extrabold ${
              lastTrigger === 'BENAR' ? 'text-[#007354]' : 'text-[#8A5F00]'
            }`}
          >
            {lastTrigger === 'BENAR'
              ? 'Terbaca: Angguk BENAR'
              : 'Terbaca: Dongak LEWAT'}
          </div>
        )}

        {testState === 'listening' && !sampleSeen && (
          <p className="text-[11px] font-semibold text-[#4A5568] leading-snug">
            Belum ada sinyal gerak. Di komputer/laptop, gunakan tombol layar atau panah{' '}
            <strong className="text-[#1A2238]">← / →</strong> saat bermain.
          </p>
        )}

        {testState === 'denied' && (
          <p className="text-[11px] font-semibold text-[#A34800] leading-snug">
            Aktifkan izin gerak di pengaturan browser, atau langsung pakai tombol besar di layar.
          </p>
        )}

        {testState === 'unsupported' && (
          <p className="text-[11px] font-semibold text-[#4A5568] leading-snug">
            Perangkat ini tidak memiliki sensor miring. Saat bermain tersedia tombol besar &amp; tombol panah ← / →.
          </p>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {testState !== 'listening' ? (
          <button
            type="button"
            onClick={handleActivate}
            disabled={testState === 'calibrating' || testState === 'unsupported'}
            className="flex-1 min-w-[140px] min-h-[44px] px-3.5 rounded-xl bg-[#0072B2] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_3px_0_#005586] active:translate-y-0.5 active:shadow-[0_1px_0_#005586] transition-[transform,box-shadow] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testState === 'calibrating' ? 'animate-spin' : ''}`} />
            {testState === 'calibrating'
              ? 'Mengkalibrasi...'
              : 'Aktifkan & Tes Sensor'}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleActivate}
              className="flex-1 min-w-[120px] min-h-[44px] px-3 rounded-xl bg-[#0072B2] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_3px_0_#005586] active:translate-y-0.5 active:shadow-[0_1px_0_#005586] transition-[transform,box-shadow]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Kalibrasi Ulang
            </button>
            <button
              type="button"
              onClick={handleStop}
              className="min-h-[44px] px-3 rounded-xl bg-white text-[#1A2238] text-xs font-extrabold shadow-[0_3px_0_#CBD5E1] active:translate-y-0.5 active:shadow-[0_1px_0_#CBD5E1] transition-[transform,box-shadow]"
            >
              Selesai
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.play('tap');
            onToggleInvert();
          }}
          aria-pressed={invertTilt}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-[0_3px_0_var(--lip)] active:translate-y-0.5 active:shadow-[0_1px_0_var(--lip)] ${
            invertTilt
              ? 'bg-[#1A2238] text-white [--lip:#0D1220]'
              : 'bg-white text-[#1A2238] [--lip:#CBD5E1]'
          }`}
        >
          <FlipVertical2 className="w-3.5 h-3.5" />
          {invertTilt ? 'Arah Dibalik' : 'Balik Arah'}
        </button>
      </div>
    </div>
  );
};
