import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Compass, RefreshCw } from 'lucide-react';
import {
  calibrateBaseline,
  getSensorAvailability,
  requestMotionPermission,
  subscribeTilt,
  type SensorSource,
} from '../utils/sensors';
import { soundEngine } from '../audio/soundEngine';

export interface SensorTesterProps {
  compact?: boolean;
  invertTilt: boolean;
  onToggleInvert: () => void;
}

export const SensorTester: React.FC<SensorTesterProps> = ({
  compact = false,
  invertTilt,
  onToggleInvert,
}) => {
  const [testing, setTesting] = useState<boolean>(false);
  const [status, setStatus] = useState<string>('');
  const [source, setSource] = useState<SensorSource>('none');
  const [lastTrigger, setLastTrigger] = useState<'BENAR' | 'LEWAT' | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const calCancelRef = useRef<(() => void) | null>(null);

  const stopTest = () => {
    calCancelRef.current?.();
    calCancelRef.current = null;
    unsubRef.current?.();
    unsubRef.current = null;
    setTesting(false);
    setLastTrigger(null);
    if (barRef.current) {
      barRef.current.style.transform = 'translateX(0%)';
    }
  };

  useEffect(() => {
    return () => {
      calCancelRef.current?.();
      unsubRef.current?.();
    };
  }, []);

  const startTest = async () => {
    soundEngine.play('tap');
    stopTest();
    const avail = getSensorAvailability();
    if (avail === 'unsupported') {
      setStatus('Perangkat ini tidak punya sensor gerak — gunakan tombol sentuh.');
      return;
    }

    setTesting(true);
    setStatus('Meminta izin & kalibrasi 0,6 detik...');

    const perm = await requestMotionPermission();
    if (perm !== 'granted') {
      setTesting(false);
      setStatus('Izin sensor ditolak — gunakan tombol sentuh saat bermain.');
      return;
    }

    const cal = calibrateBaseline(600);
    calCancelRef.current = cal.cancel;
    const res = await cal.promise;
    calCancelRef.current = null;

    if (res.source === 'none') {
      setTesting(false);
      setStatus('Sensor tidak merespons di browser ini — gunakan tombol sentuh.');
      return;
    }

    setSource(res.source);
    setStatus('Coba angguk/dongak sekarang untuk cek arah.');

    unsubRef.current = subscribeTilt({
      baselineZ: res.baselineZ,
      baselineBeta: res.baselineBeta,
      invertTilt,
      onSourceChange: (s) => setSource(s),
      onSample: (_delta, meta) => {
        if (!meta || !barRef.current) return;
        barRef.current.style.transform = `translateX(${meta.normalized * 42}%)`;
      },
      onTrigger: (dir) => {
        setLastTrigger(dir);
        soundEngine.play(dir === 'BENAR' ? 'correct' : 'skip');
      },
    });
  };

  return (
    <div className="rounded-2xl bg-[#F6EFE2] border-2 border-[#E5DCCB] p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white text-[#0072B2] flex items-center justify-center shrink-0 shadow-[0_2px_0_#D6CBB6]">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-xs font-black text-[#1A2238]">Uji & Arah Sensor</div>
            <div className="text-[11px] font-bold text-[#4A5568]">
              {invertTilt ? 'Arah: Dibalik' : 'Arah: Standar'}
              {testing && source !== 'none' ? ` · ${source === 'motion' ? 'Akselerometer' : 'Orientasi'}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('tap');
              if (testing) stopTest();
              onToggleInvert();
            }}
            aria-pressed={invertTilt}
            className="min-h-[40px] px-2.5 rounded-xl bg-white border-2 border-[#E5DCCB] text-xs font-black text-[#1A2238] inline-flex items-center gap-1 active:translate-y-0.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#0072B2]" />
            Balik Arah
          </button>
          <button
            type="button"
            onClick={testing ? stopTest : () => void startTest()}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-black inline-flex items-center gap-1 active:translate-y-0.5 ${
              testing
                ? 'bg-[#D55E00] text-white'
                : 'bg-[#0072B2] text-white'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Stop' : 'Tes'}
          </button>
        </div>
      </div>

      {testing && (
        <div className="flex flex-col gap-1.5">
          <div className="relative h-3 rounded-full bg-white border border-[#D6CBB6] overflow-hidden flex items-center justify-center">
            <div className="w-0.5 h-full bg-[#CBD5E1]" aria-hidden="true" />
            <div
              ref={barRef}
              className="absolute w-5 h-5 rounded-full bg-[#0072B2] border-2 border-white shadow-sm will-change-transform"
              style={{ transform: 'translateX(0%)' }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-black text-[#4A5568]">
            <span className="text-[#D55E00]">← LEWAT</span>
            <span>{lastTrigger ? `Terdeteksi: ${lastTrigger}` : 'Netral'}</span>
            <span className="text-[#009E73]">BENAR →</span>
          </div>
        </div>
      )}

      {(!compact || status) && status && (
        <p className="text-[11px] font-bold text-[#4A5568] leading-snug">{status}</p>
      )}
    </div>
  );
};
