import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, X } from 'lucide-react';
import { createSpeechController, isSpeechAvailable, SpeechController } from '../utils/speechEngine';
import { normalizeIdAffix } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';

export interface ClueMicBarProps {
  lockedWords: string[];
  placeholder?: string;
  submitLabel?: string;
  disabled?: boolean;
  onWordSubmit: (word: string) => { accepted: boolean; duplicate?: boolean; message?: string };
  onUndoLast?: () => void;
  /** Increment to force abortCleanly() (e.g. right before PrivacyHandoff). */
  abortSignal?: number;
}

export const ClueMicBar: React.FC<ClueMicBarProps> = ({
  lockedWords,
  placeholder = 'Ketik kata lalu tekan Enter...',
  submitLabel = 'Kunci',
  disabled = false,
  onWordSubmit,
  onUndoLast,
  abortSignal = 0,
}) => {
  const [text, setText] = useState<string>('');
  const [listening, setListening] = useState<boolean>(false);
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toast, setToast] = useState<{ text: string; tone: 'warn' | 'info' } | null>(null);

  const speechRef = useRef<SpeechController | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string, tone: 'warn' | 'info' = 'warn') => {
    setToast({ text: msg, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  };

  useEffect(() => {
    speechRef.current = createSpeechController();
    const handleOnline = () => setOnline(true);
    const handleOffline = () => {
      setOnline(false);
      speechRef.current?.abortCleanly();
      setListening(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      speechRef.current?.abortCleanly();
    };
  }, []);

  useEffect(() => {
    if (abortSignal > 0) {
      speechRef.current?.abortCleanly();
      setListening(false);
    }
  }, [abortSignal]);

  const micAvailable = online && isSpeechAvailable();

  const processCandidate = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;

    const norm = normalizeIdAffix(cleaned);
    if (!norm) return;

    const isLocalDuplicate = lockedWords.some((w) => normalizeIdAffix(w) === norm);
    if (isLocalDuplicate) {
      soundEngine.play('skip');
      showToast('Sudah disebut!', 'warn');
      return;
    }

    const res = onWordSubmit(cleaned);
    if (res.duplicate) {
      soundEngine.play('skip');
      showToast(res.message || 'Sudah disebut!', 'warn');
      return;
    }
    if (!res.accepted && res.message) {
      soundEngine.play('skip');
      showToast(res.message, 'warn');
      return;
    }
    if (res.accepted) {
      soundEngine.play('correct');
      setText('');
      if (res.message) showToast(res.message, 'info');
    }
  };

  const handleMicToggle = () => {
    if (disabled) return;
    soundEngine.unlockAudio();

    if (listening) {
      speechRef.current?.abortCleanly();
      setListening(false);
      return;
    }

    if (!micAvailable) {
      showToast('Mode offline / tanpa mic — ketik manual ya!', 'info');
      return;
    }

    soundEngine.play('tap');
    const started = speechRef.current?.start({
      onResult: (transcript) => {
        setListening(false);
        processCandidate(transcript);
      },
      onError: (msg) => {
        setListening(false);
        showToast(msg, 'info');
      },
      onEnd: () => {
        setListening(false);
      },
    });
    if (started) setListening(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    soundEngine.unlockAudio();
    processCandidate(text);
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl px-4 py-2 text-center text-sm font-extrabold ${
            toast.tone === 'warn'
              ? 'bg-[#E69F00] text-[#1A2238]'
              : 'bg-[#1A2238] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={disabled}
          aria-label={listening ? 'Hentikan rekaman suara' : 'Tekan untuk bicara'}
          aria-pressed={listening}
          style={{
            ['--lip' as string]: listening
              ? '#A34800'
              : micAvailable
              ? '#007354'
              : '#CBD5E1',
          }}
          className={`mb-tactile min-w-[56px] min-h-[56px] rounded-2xl flex items-center justify-center shrink-0 touch-manipulation ${
            listening
              ? 'bg-[#D55E00] text-white animate-pulse'
              : micAvailable
              ? 'bg-[#009E73] text-[#1A2238]'
              : 'bg-[#E2E8F0] text-[#4A5568]'
          }`}
        >
          {listening || micAvailable ? (
            <Mic className="w-6 h-6" />
          ) : (
            <MicOff className="w-5 h-5" />
          )}
        </button>

        <input
          type="text"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="words"
          className="flex-1 min-w-0 min-h-[56px] rounded-2xl border-2 border-[#E2E8F0] bg-white px-4 text-base font-bold text-[#1A2238] placeholder:text-[#4A5568]/60"
        />

        <button
          type="submit"
          disabled={disabled || !text.trim()}
          style={{ ['--lip' as string]: '#005586' }}
          className="mb-tactile min-w-[56px] min-h-[56px] px-4 rounded-2xl bg-[#0072B2] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{submitLabel}</span>
        </button>
      </form>

      {!micAvailable && (
        <p className="text-xs font-bold text-[#4A5568] text-center">
          Input suara tidak aktif saat offline/tidak didukung — ketik manual tetap lancar.
        </p>
      )}

      {lockedWords.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {lockedWords.map((word, idx) => {
            const isLast = idx === lockedWords.length - 1;
            return (
              <span
                key={`${word}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border-2 border-[#E2E8F0] px-3 py-1.5 text-sm font-extrabold text-[#1A2238]"
              >
                <span>{word}</span>
                {isLast && onUndoLast && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('tap');
                      onUndoLast();
                    }}
                    aria-label={`Batalkan kata terakhir ${word}`}
                    className="w-6 h-6 rounded-full bg-[#D55E00] text-white flex items-center justify-center hover:opacity-90"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
