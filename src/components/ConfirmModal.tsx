import React from 'react';
import { TactileButton } from './TactileButton';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Keluar',
  cancelLabel = 'Lanjut Main',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2238]/65 p-4 mb-safe-overlay"
    >
      <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto mb-surface p-6 landscape:p-4 text-center flex flex-col gap-4 landscape:gap-2.5">
        <h2 id="confirm-modal-title" className="text-xl font-black text-[#1A2238]">
          {title}
        </h2>
        <p className="text-sm font-semibold text-[#4A5568]">{message}</p>
        <div className="flex flex-col gap-2.5 pt-1">
          <TactileButton variant="primary" onClick={onCancel} className="w-full">
            {cancelLabel}
          </TactileButton>
          <TactileButton
            variant="neutral"
            onClick={onConfirm}
            className="w-full text-[#4A5568]"
          >
            {confirmLabel}
          </TactileButton>
        </div>
      </div>
    </div>
  );
};
