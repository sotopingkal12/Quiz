import React from 'react';
import { HelpCircle, Play } from 'lucide-react';
import { TactileButton } from './TactileButton';
import { RuleFlashcards } from './RuleFlashcards';
import type { MiniGameId } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export interface GameSetupShellProps {
  gameId: MiniGameId;
  title: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor?: string;
  iconLip: string;
  startVariant?: 'primary' | 'correct';
  startLabel?: string;
  onStart: () => void;
  ruleDeck: {
    showRules: boolean;
    hasSeen: boolean;
    openRules: () => void;
    closeAndMarkSeen: () => void;
  };
  children?: React.ReactNode;
}

export const GameSetupShell: React.FC<GameSetupShellProps> = ({
  gameId,
  title,
  icon,
  iconBg,
  iconColor = '#FFFFFF',
  iconLip,
  startVariant = 'primary',
  startLabel = 'Mulai',
  onStart,
  ruleDeck,
  children,
}) => {
  return (
    <div className="flex-1 flex flex-col justify-center py-2 mb-pop-in">
      <div className="w-full max-w-md mx-auto mb-surface p-5 sm:p-6 flex flex-col items-center text-center gap-4">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: iconBg,
            color: iconColor,
            boxShadow: `inset 0 2px 0 rgba(255,255,255,0.22), 0 4px 0 ${iconLip}`,
          }}
          aria-hidden="true"
        >
          {icon}
        </div>

        <h1 className="mb-card-title text-[#1A2238]">{title}</h1>

        {children && <div className="w-full flex flex-col gap-3">{children}</div>}

        <div className="w-full flex flex-col gap-2 pt-1">
          <TactileButton
            variant={startVariant}
            size="lg"
            onClick={onStart}
            className="w-full"
          >
            <Play className="w-5 h-5" />
            {startLabel}
          </TactileButton>

          <button
            type="button"
            onClick={() => {
              soundEngine.play('tap');
              ruleDeck.openRules();
            }}
            className="w-full min-h-[44px] rounded-xl text-xs font-extrabold text-[#4A5568] hover:text-[#1A2238] hover:bg-[#F6EFE2] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-[#0072B2]" />
            Cara Main
          </button>
        </div>
      </div>

      <RuleFlashcards
        gameId={gameId}
        gameTitle={title}
        isOpen={ruleDeck.showRules}
        isReturningPlayer={ruleDeck.hasSeen}
        onComplete={ruleDeck.closeAndMarkSeen}
        onSkip={ruleDeck.closeAndMarkSeen}
      />
    </div>
  );
};
