interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionResultItem;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechAvailable(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean(getSpeechCtor()) && navigator.onLine;
}

export interface SpeechListenCallbacks {
  onResult: (transcript: string) => void;
  onError: (message: string, code?: string) => void;
  onEnd: () => void;
}

export class SpeechController {
  private recognition: SpeechRecognitionInstance | null = null;
  private listening = false;

  isListening(): boolean {
    return this.listening;
  }

  start(callbacks: SpeechListenCallbacks): boolean {
    this.abortCleanly();

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacks.onError('Browser ini tidak mendukung input suara. Gunakan ketik manual.', 'unsupported');
      return false;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      callbacks.onError('Sedang offline. Gunakan ketik manual atau tombol layar.', 'offline');
      return false;
    }

    const recognition = new Ctor();
    recognition.lang = 'id-ID';
    // Avoid Android Chrome auto-beep loop and duplicate isFinal bug #40272768
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    this.recognition = recognition;
    this.listening = true;

    recognition.onresult = (event) => {
      const results = event.results;
      const last = results.length > 0 ? results[results.length - 1] : null;
      const transcript = last && last[0] ? last[0].transcript.trim() : '';
      if (transcript) {
        callbacks.onResult(transcript);
      } else {
        callbacks.onError('Suara tidak terdengar, coba lagi', 'no-speech');
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error;
      if (code === 'no-speech') {
        callbacks.onError('Suara tidak terdengar, coba lagi', code);
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        callbacks.onError('Izin mikrofon belum aktif. Gunakan ketik manual.', code);
      } else if (code === 'network') {
        callbacks.onError('Koneksi suara terputus. Gunakan ketik manual.', code);
      } else if (code === 'aborted') {
        // Intentional abortCleanly(); stay silent
      } else {
        callbacks.onError('Gagal menangkap suara, coba lagi.', code);
      }
    };

    recognition.onend = () => {
      if (this.recognition === recognition) {
        this.recognition = null;
        this.listening = false;
      }
      callbacks.onEnd();
    };

    try {
      recognition.start();
      return true;
    } catch {
      this.abortCleanly();
      callbacks.onError('Mikrofon sedang sibuk, coba sebentar lagi.', 'start-failed');
      return false;
    }
  }

  /**
   * Always null out handlers and call recognition.abort() (NEVER stop()).
   * Call in useEffect cleanup AND right before PrivacyHandoff.
   */
  abortCleanly(): void {
    const rec = this.recognition;
    this.recognition = null;
    this.listening = false;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.abort();
    } catch {
      // Already stopped
    }
  }
}

export function createSpeechController(): SpeechController {
  return new SpeechController();
}
