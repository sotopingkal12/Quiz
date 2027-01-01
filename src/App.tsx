import React, { useEffect, useState } from 'react';
import { SessionProvider, useSession } from './state/sessionStore';
import { GAME_REGISTRY, getGameMeta } from './games/registry';
import { Layout } from './components/Layout';
import { HomeLobby } from './components/HomeLobby';
import { PlayerSetupModal } from './components/PlayerSetupModal';
import { PauseOverlay } from './components/PauseOverlay';
import { ConfirmModal } from './components/ConfirmModal';
import { RoundSummary } from './components/RoundSummary';
import { PodiumScreen } from './components/PodiumScreen';
import { CustomDeckModal } from './components/CustomDeckModal';
import { KartuTakdirModal } from './components/KartuTakdirModal';
import { getTakdirDef } from './utils/kartuTakdir';
import { soundEngine } from './audio/soundEngine';
import { acquireWakeLockController } from './utils/sensors';

const AppShell: React.FC = () => {
  const {
    state,
    dispatch,
    isPaused,
    pauseGame,
    resumeGame,
    storageError,
    clearStorageError,
    addCustomPack,
    updateCustomPack,
    deleteCustomPack,
  } = useSession();
  const [setupOpen, setSetupOpen] = useState<boolean>(false);
  const [customDecksOpen, setCustomDecksOpen] = useState<boolean>(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);

  const activeMeta = getGameMeta(state.selectedGame);

  // Keep phone screen awake during ALL 8 active mini-games (released when paused or returning to menu)
  useEffect(() => {
    if (state.screen !== 'PLAYING' || isPaused) return;
    const release = acquireWakeLockController();
    return () => {
      release();
    };
  }, [state.screen, isPaused]);

  const handleRequestHome = () => {
    if (state.screen === 'PLAYING') {
      pauseGame();
      setExitConfirmOpen(true);
      return;
    }
    dispatch({ type: 'GO_HOME' });
  };

  const handleConfirmExit = () => {
    setExitConfirmOpen(false);
    resumeGame();
    dispatch({ type: 'GO_HOME' });
  };

  const handleSummaryContinue = () => {
    soundEngine.play('tap');
    if (state.medley?.active) {
      dispatch({ type: 'NEXT_MEDLEY_GAME' });
      return;
    }
    if (state.selectedGame) {
      dispatch({ type: 'START_GAME', gameId: state.selectedGame });
      return;
    }
    dispatch({ type: 'GO_HOME' });
  };

  const headerTitle =
    state.screen === 'PLAYING' && activeMeta ? activeMeta.title : 'MainBertiga';

  const ActiveGameComponent = activeMeta?.component;

  return (
    <Layout
      title={headerTitle}
      showHome={state.screen !== 'HOME'}
      showPause={state.screen === 'PLAYING'}
      settings={state.settings}
      onUpdateSettings={(patch) => dispatch({ type: 'UPDATE_SETTINGS', patch })}
      onHome={handleRequestHome}
      onPause={pauseGame}
    >
      {storageError && (
        <div
          role="alert"
          className="mb-3 rounded-xl bg-[#D55E00] text-white px-3.5 py-2.5 text-xs font-extrabold flex items-center justify-between gap-2"
        >
          <span className="flex-1 text-left">{storageError}</span>
          <button
            type="button"
            onClick={clearStorageError}
            aria-label="Tutup peringatan penyimpanan"
            className="shrink-0 px-2 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white font-black"
          >
            Tutup
          </button>
        </div>
      )}

      {state.screen === 'PLAYING' && state.medley?.active && (() => {
        const activeTakdir = getTakdirDef(state.medley.activeTakdirCard);
        return (
          <div className="mb-2.5 rounded-xl border border-[#E69F00]/60 bg-[#E69F00]/12 px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-extrabold text-[#1A2238]">
            <div className="flex items-center gap-2 shrink-0">
              <span>Medley {state.medley.currentIndex + 1}/{state.medley.queue.length}</span>
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                {state.medley.queue.map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2 h-2 rounded-full ${
                      idx === state.medley?.currentIndex
                        ? 'bg-[#D55E00]'
                        : idx < (state.medley?.currentIndex ?? 0)
                        ? 'bg-[#009E73]'
                        : 'bg-[#CBD5E1]'
                    }`}
                  />
                ))}
              </span>
            </div>
            {activeTakdir && (
              <span className="rounded-md bg-[#E69F00] text-[#1A2238] px-2 py-0.5 text-[11px] font-black truncate">
                {activeTakdir.title}
              </span>
            )}
          </div>
        );
      })()}

      {state.screen === 'HOME' && (
        <HomeLobby
          players={state.players}
          difficultyFilter={state.difficultyFilter}
          selectedPackIds={state.selectedPackIds}
          customPacks={state.customPacks}
          games={GAME_REGISTRY}
          onEditPlayers={() => setSetupOpen(true)}
          onResetScores={() => dispatch({ type: 'RESET_SCORES' })}
          onSetDifficulty={(filter) => dispatch({ type: 'SET_DIFFICULTY', filter })}
          onTogglePack={(packId) => dispatch({ type: 'TOGGLE_PACK', packId })}
          onOpenCustomDecks={() => setCustomDecksOpen(true)}
          onStartMedley={() => dispatch({ type: 'START_MEDLEY' })}
          onSelectGame={(gameId) => dispatch({ type: 'START_GAME', gameId })}
        />
      )}

      {state.screen === 'PLAYING' && ActiveGameComponent && (
        <ActiveGameComponent
          players={state.players}
          turnOffset={state.turnOffset}
          difficultyFilter={state.difficultyFilter}
          selectedPackIds={state.selectedPackIds}
          ageAssistEnabled={state.settings.ageAssistEnabled}
          isPaused={isPaused}
          onPause={pauseGame}
          onResume={resumeGame}
          onRoundComplete={(payload) => dispatch({ type: 'COMPLETE_ROUND', payload })}
          onExitToMenu={handleRequestHome}
        />
      )}

      {state.screen === 'PLAYING' && !ActiveGameComponent && (
        <div className="mb-surface p-6 text-center my-auto">
          <p className="text-base font-black text-[#1A2238]">Permainan tidak ditemukan</p>
        </div>
      )}

      {state.screen === 'ROUND_RESULT' && state.lastRoundResult && (
        <RoundSummary
          players={state.players}
          result={state.lastRoundResult}
          medley={state.medley}
          gameTitle={activeMeta?.title ?? 'Permainan'}
          onContinue={handleSummaryContinue}
          onGoHome={() => dispatch({ type: 'GO_HOME' })}
          onGoPodium={() => dispatch({ type: 'GO_PODIUM' })}
        />
      )}

      {state.screen === 'FINAL_PODIUM' && (
        <PodiumScreen
          players={state.players}
          medley={state.medley}
          onPlayAgain={() => {
            dispatch({ type: 'RESET_SCORES' });
            if (state.medley?.active) {
              dispatch({ type: 'START_MEDLEY' });
            } else if (state.selectedGame) {
              dispatch({ type: 'START_GAME', gameId: state.selectedGame });
            } else {
              dispatch({ type: 'GO_HOME' });
            }
          }}
          onGoHome={() => dispatch({ type: 'GO_HOME' })}
        />
      )}

      <PlayerSetupModal
        open={setupOpen}
        players={state.players}
        onClose={() => setSetupOpen(false)}
        onSave={(updated) => dispatch({ type: 'UPDATE_PLAYERS', players: updated })}
      />

      <CustomDeckModal
        open={customDecksOpen}
        customPacks={state.customPacks}
        onClose={() => setCustomDecksOpen(false)}
        onAddPack={addCustomPack}
        onUpdatePack={updateCustomPack}
        onDeletePack={deleteCustomPack}
      />

      {state.medley?.active &&
        state.medley.pendingTakdirChoices &&
        state.medley.pendingTakdirPicker !== null &&
        state.medley.pendingTakdirPicker !== undefined && (
          <KartuTakdirModal
            open={true}
            nextRoundNumber={state.medley.currentIndex + 2}
            nextGameTitle={
              getGameMeta(state.medley.queue[state.medley.currentIndex + 1] ?? null)?.title ??
              'Permainan Berikutnya'
            }
            choices={state.medley.pendingTakdirChoices}
            picker={state.medley.pendingTakdirPicker}
            players={state.players}
            onSelect={(cardId) => dispatch({ type: 'SELECT_TAKDIR_CARD', cardId })}
          />
        )}

      <PauseOverlay
        open={state.screen === 'PLAYING' && isPaused && !exitConfirmOpen}
        onResume={resumeGame}
        onRequestExit={() => setExitConfirmOpen(true)}
      />

      <ConfirmModal
        open={exitConfirmOpen}
        title="Keluar ke Beranda?"
        message="Progres ronde yang sedang berjalan akan berhenti."
        confirmLabel="Keluar"
        cancelLabel="Lanjut Main"
        onConfirm={handleConfirmExit}
        onCancel={() => {
          setExitConfirmOpen(false);
          if (state.screen === 'PLAYING') resumeGame();
        }}
      />
    </Layout>
  );
};

export default function App() {
  return (
    <SessionProvider>
      <AppShell />
    </SessionProvider>
  );
}
