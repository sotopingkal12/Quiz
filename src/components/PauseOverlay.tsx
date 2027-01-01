import React from 'react';
import { Home, Pause, Play } from 'lucide-react';
import { TactileButton } from './TactileButton';

export interface PauseOverlayProps {
  open: boolean;
  onResume: () => void;
  onRequestExit: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  open,
  onResume,
  onRequestExit,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-overlay-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A2238]/65 p-4 mb-safe-overlay"
    >
      <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto mb-surface p-6 landscape:p-4 text-center flex flex-col items-center gap-4 landscape:gap-2.5">
        <div className="w-16 h-16 landscape:w-12 landscape:h-12 rounded-2xl bg-[#E69F00] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#B57D00] shrink-0">
          <Pause className="w-8 h-8 landscape:w-6 landscape:h-6" />
        </div>
        <h2 id="pause-overlay-title" className="text-2xl landscape:text-xl font-black text-[#1A2238]">
          Permainan Dijeda
        </h2>
        <p className="text-sm font-semibold text-[#4A5568]">
          Timer berhenti sementara. Tekan lanjut untuk kembali bermain.
        </p>
        <div className="w-full flex flex-col gap-2.5 pt-1">
          <TactileButton variant="primary" onClick={onResume} className="w-full">
            <Play className="w-5 h-5" />
            Lanjut Main
          </TactileButton>
          <TactileButton
            variant="neutral"
            onClick={onRequestExit}
            className="w-full text-[#4A5568]"
          >
            <Home className="w-5 h-5" />
            Keluar
          </TactileButton>
        </div>
      </div>
    </div>
  );
};
