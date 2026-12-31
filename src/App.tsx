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
          className="mb-3 rounded-xl bg-[#D55E00] text-white px-4 py-2.5 text-xs font-extrabold text-center"
        >
          {storageError}
        </div>
      )}

      {state.screen === 'PLAYING' && state.medley?.active && (
        <div className="mb-3 rounded-2xl border-2 border-[#E69F00] bg-[#E69F00]/15 px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-extrabold text-[#1A2238]">
          <span className="shrink-0">
            Medley {state.medley.currentIndex + 1}/{state.medley.queue.length}
          </span>
          <span className="truncate text-[#4A5568]">
            {state.medley.queue
              .map((id, idx) => {
                const shortMap: Record<string, string> = {
                  tebak_di_kepala: 'Kepala',
                  abc_lima_dasar: 'ABC 5',
                  sambung_kata: 'Sambung',
                  tebak_gaya: 'Gaya',
                  bunglon: 'Bunglon',
                  wavelength_coop: 'Wavelength',
                  just_one_coop: 'Just One',
                  tebak_gambar_tipuan: 'Gambar',
                };
                const label = shortMap[id] ?? id;
                return idx === state.medley?.currentIndex ? `[${label}]` : label;
              })
              .join(' → ')}
          </span>
        </div>
      )}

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
