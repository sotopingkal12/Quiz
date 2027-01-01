import React, { createContext, useCallback, useContext, useEffect, useReducer, useState } from 'react';
import type {
  AgeTier,
  AppSettings,
  DifficultyFilter,
  KartuTakdirId,
  MedleyState,
  MiniGameId,
  Player,
  PlayerIndex,
  RoundCompletePayload,
  ScreenState,
  SessionState,
  WordPack,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { drawTakdirChoices, resolveTakdirPicker } from '../utils/kartuTakdir';
import { buildMedleyQueue, computeRoundMedleyDelta, isCoopGameId } from '../utils/medleyScoring';

const STORAGE_KEY = 'mainbertiga_session_v1';
const SCHEMA_VERSION = 1;
const DEFAULT_PACK_IDS: string[] = ['hewan', 'makanan', 'sehari_hari'];

export const DEFAULT_PLAYERS: [Player, Player, Player] = [
  {
    id: 0,
    name: 'Pemain 1',
    ageTier: 'SD',
    color: '#0072B2',
    lipColor: '#005586',
    textColor: '#FFFFFF',
    shape: 'circle',
    symbol: '●',
    score: 0,
  },
  {
    id: 1,
    name: 'Pemain 2',
    ageTier: 'SD',
    color: '#E69F00',
    lipColor: '#B57D00',
    textColor: '#1A2238',
    shape: 'triangle',
    symbol: '▲',
    score: 0,
  },
  {
    id: 2,
    name: 'Pemain 3',
    ageTier: 'SMP',
    color: '#009E73',
    lipColor: '#007354',
    textColor: '#1A2238',
    shape: 'diamond',
    symbol: '◆',
    score: 0,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  vibrationEnabled: true,
  invertTilt: false,
  ageAssistEnabled: true,
};

export function createInitialSessionState(): SessionState {
  return {
    schemaVersion: SCHEMA_VERSION,
    screen: 'HOME',
    players: DEFAULT_PLAYERS.map((p) => ({ ...p })) as [Player, Player, Player],
    difficultyFilter: 'ALL',
    selectedPackIds: [...DEFAULT_PACK_IDS],
    selectedGame: null,
    turnOffset: 0,
    settings: { ...DEFAULT_SETTINGS },
    customPacks: [],
    medley: null,
    lastRoundResult: null,
    lastSavedAt: Date.now(),
  };
}

function isPlainArrayOfStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function sanitizePlayer(raw: unknown, fallback: Player): Player {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const candidate = raw as Partial<Player>;
  const name =
    typeof candidate.name === 'string' && candidate.name.trim().length > 0
      ? candidate.name.trim().slice(0, 18)
      : fallback.name;
  const ageTier: AgeTier = candidate.ageTier === 'SMP' ? 'SMP' : 'SD';
  const score =
    typeof candidate.score === 'number' && Number.isFinite(candidate.score)
      ? Math.max(0, Math.floor(candidate.score))
      : 0;
  return {
    ...fallback,
    name,
    ageTier,
    score,
  };
}

function sanitizeCustomPacks(raw: unknown): WordPack[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is WordPack => {
      if (!entry || typeof entry !== 'object') return false;
      const p = entry as Partial<WordPack>;
      return (
        typeof p.id === 'string' &&
        p.id.trim().length > 0 &&
        typeof p.title === 'string' &&
        p.isBuiltIn === false &&
        Array.isArray(p.items)
      );
    })
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: typeof p.description === 'string' ? p.description : '',
      isBuiltIn: false,
      schemaVersion: typeof p.schemaVersion === 'number' ? p.schemaVersion : SCHEMA_VERSION,
      items: p.items,
    }));
}

function loadPersistedState(): SessionState {
  const fallback = createInitialSessionState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) return fallback;

    const players: [Player, Player, Player] = [
      sanitizePlayer(parsed.players?.[0], DEFAULT_PLAYERS[0]),
      sanitizePlayer(parsed.players?.[1], DEFAULT_PLAYERS[1]),
      sanitizePlayer(parsed.players?.[2], DEFAULT_PLAYERS[2]),
    ];

    const difficultyFilter: DifficultyFilter =
      parsed.difficultyFilter === 'SD' ||
      parsed.difficultyFilter === 'SMP' ||
      parsed.difficultyFilter === 'ALL'
        ? parsed.difficultyFilter
        : 'ALL';

    const selectedPackIds =
      isPlainArrayOfStrings(parsed.selectedPackIds) && parsed.selectedPackIds.length > 0
        ? parsed.selectedPackIds
        : [...DEFAULT_PACK_IDS];

    const turnOffset: PlayerIndex =
      parsed.turnOffset === 0 || parsed.turnOffset === 1 || parsed.turnOffset === 2
        ? parsed.turnOffset
        : 0;

    const settings: AppSettings = {
      soundEnabled:
        typeof parsed.settings?.soundEnabled === 'boolean'
          ? parsed.settings.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      vibrationEnabled:
        typeof parsed.settings?.vibrationEnabled === 'boolean'
          ? parsed.settings.vibrationEnabled
          : DEFAULT_SETTINGS.vibrationEnabled,
      invertTilt:
        typeof parsed.settings?.invertTilt === 'boolean'
          ? parsed.settings.invertTilt
          : DEFAULT_SETTINGS.invertTilt,
      ageAssistEnabled:
        typeof parsed.settings?.ageAssistEnabled === 'boolean'
          ? parsed.settings.ageAssistEnabled
          : DEFAULT_SETTINGS.ageAssistEnabled,
    };

    const customPacks = sanitizeCustomPacks(parsed.customPacks);
    const restoredMedley: MedleyState | null =
      parsed.medley &&
      parsed.medley.active === true &&
      Array.isArray(parsed.medley.queue) &&
      parsed.medley.queue.length > 0
        ? {
            active: true,
            queue: parsed.medley.queue,
            currentIndex:
              typeof parsed.medley.currentIndex === 'number' ? parsed.medley.currentIndex : 0,
            medleyPoints:
              Array.isArray(parsed.medley.medleyPoints) && parsed.medley.medleyPoints.length === 3
                ? (parsed.medley.medleyPoints as [number, number, number])
                : [0, 0, 0],
            completedResults: Array.isArray(parsed.medley.completedResults)
              ? parsed.medley.completedResults
              : [],
            activeTakdirCard: parsed.medley.activeTakdirCard ?? null,
            takdirHistory: Array.isArray(parsed.medley.takdirHistory)
              ? parsed.medley.takdirHistory
              : [],
            pendingTakdirChoices: parsed.medley.pendingTakdirChoices ?? null,
            pendingTakdirPicker: parsed.medley.pendingTakdirPicker ?? null,
            lastRoundMeta: parsed.medley.lastRoundMeta ?? null,
          }
        : null;

    return {
      ...fallback,
      players,
      difficultyFilter,
      selectedPackIds,
      turnOffset,
      settings,
      customPacks,
      medley: restoredMedley,
      lastSavedAt: typeof parsed.lastSavedAt === 'number' ? parsed.lastSavedAt : Date.now(),
    };
  } catch {
    return fallback;
  }
}

export type SessionAction =
  | { type: 'UPDATE_PLAYERS'; players: { name: string; ageTier: AgeTier }[] }
  | { type: 'SET_DIFFICULTY'; filter: DifficultyFilter }
  | { type: 'TOGGLE_PACK'; packId: string }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<AppSettings> }
  | { type: 'START_GAME'; gameId: MiniGameId }
  | { type: 'START_MEDLEY'; queue?: MiniGameId[] }
  | { type: 'COMPLETE_ROUND'; payload: RoundCompletePayload }
  | { type: 'NEXT_MEDLEY_GAME' }
  | { type: 'SELECT_TAKDIR_CARD'; cardId: KartuTakdirId }
  | { type: 'GO_PODIUM' }
  | { type: 'GO_HOME' }
  | { type: 'RESET_SCORES' }
  | { type: 'ADD_CUSTOM_PACK'; pack: WordPack }
  | { type: 'UPDATE_CUSTOM_PACK'; pack: WordPack }
  | { type: 'DELETE_CUSTOM_PACK'; packId: string }
  | { type: 'SET_SCREEN'; screen: ScreenState };

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  const now = Date.now();
  switch (action.type) {
    case 'UPDATE_PLAYERS': {
      const updated = state.players.map((player, index) => {
        const next = action.players[index];
        if (!next) return player;
        return {
          ...player,
          name: next.name.trim().slice(0, 18) || DEFAULT_PLAYERS[index].name,
          ageTier: next.ageTier,
        };
      }) as [Player, Player, Player];
      return { ...state, players: updated, lastSavedAt: now };
    }
    case 'SET_DIFFICULTY':
      return { ...state, difficultyFilter: action.filter, lastSavedAt: now };
    case 'TOGGLE_PACK': {
      const exists = state.selectedPackIds.includes(action.packId);
      if (exists && state.selectedPackIds.length === 1) return state;
      const selectedPackIds = exists
        ? state.selectedPackIds.filter((id) => id !== action.packId)
        : [...state.selectedPackIds, action.packId];
      return { ...state, selectedPackIds, lastSavedAt: now };
    }
    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.patch },
        lastSavedAt: now,
      };
    case 'START_GAME':
      return {
        ...state,
        screen: 'PLAYING',
        selectedGame: action.gameId,
        medley: null,
        lastRoundResult: null,
        lastSavedAt: now,
      };
    case 'START_MEDLEY': {
      const queue = action.queue && action.queue.length === 3 ? action.queue : buildMedleyQueue();
      const resetPlayers = state.players.map((p) => ({ ...p, score: 0 })) as [
        Player,
        Player,
        Player,
      ];
      return {
        ...state,
        players: resetPlayers,
        screen: 'PLAYING',
        selectedGame: queue[0],
        medley: {
          active: true,
          queue: [...queue],
          currentIndex: 0,
          medleyPoints: [0, 0, 0],
          completedResults: [],
          activeTakdirCard: null,
          takdirHistory: [null],
          pendingTakdirChoices: null,
          pendingTakdirPicker: null,
          lastRoundMeta: null,
        },
        lastRoundResult: null,
        lastSavedAt: now,
      };
    }
    case 'COMPLETE_ROUND': {
      const { payload } = action;
      const nextTurnOffset = ((state.turnOffset + 1) % 3) as PlayerIndex;

      if (state.medley?.active) {
        const roundIndex = state.medley.currentIndex;
        const activeCard = state.medley.activeTakdirCard ?? null;
        const { points: delta, catchUpApplied, takdirNote } = computeRoundMedleyDelta(payload, {
          roundIndex,
          medleyPointsBefore: state.medley.medleyPoints,
          activeTakdirCard: activeCard,
        });
        const medleyPoints: [number, number, number] = [
          Math.max(0, state.medley.medleyPoints[0] + delta[0]),
          Math.max(0, state.medley.medleyPoints[1] + delta[1]),
          Math.max(0, state.medley.medleyPoints[2] + delta[2]),
        ];
        const players = state.players.map((p, idx) => ({
          ...p,
          score: medleyPoints[idx],
        })) as [Player, Player, Player];

        return {
          ...state,
          players,
          turnOffset: nextTurnOffset,
          screen: 'ROUND_RESULT',
          lastRoundResult: payload,
          medley: {
            ...state.medley,
            medleyPoints,
            completedResults: [...state.medley.completedResults, payload],
            lastRoundMeta: {
              roundIndex,
              points: delta,
              cardId: activeCard,
              takdirNote,
              catchUpApplied,
            },
          },
          lastSavedAt: now,
        };
      }

      const players = state.players.map((p, idx) => ({
        ...p,
        score: p.score + (payload.rawScores[idx] ?? 0),
      })) as [Player, Player, Player];

      return {
        ...state,
        players,
        turnOffset: nextTurnOffset,
        screen: 'ROUND_RESULT',
        lastRoundResult: payload,
        lastSavedAt: now,
      };
    }
    case 'NEXT_MEDLEY_GAME': {
      if (!state.medley?.active) {
        return { ...state, screen: 'HOME', selectedGame: null, lastSavedAt: now };
      }
      const nextIndex = state.medley.currentIndex + 1;
      if (nextIndex >= state.medley.queue.length) {
        return { ...state, screen: 'FINAL_PODIUM', lastSavedAt: now };
      }
      const nextGameId = state.medley.queue[nextIndex];
      const nextMode = isCoopGameId(nextGameId) ? 'COOP' : 'COMPETITIVE';
      const choices = drawTakdirChoices(nextIndex, nextMode, state.medley.medleyPoints);
      const picker = resolveTakdirPicker(state.medley.medleyPoints);
      return {
        ...state,
        medley: {
          ...state.medley,
          pendingTakdirChoices: choices,
          pendingTakdirPicker: picker,
        },
        lastSavedAt: now,
      };
    }
    case 'SELECT_TAKDIR_CARD': {
      if (!state.medley?.active) return state;
      const nextIndex = state.medley.currentIndex + 1;
      if (nextIndex >= state.medley.queue.length) {
        return { ...state, screen: 'FINAL_PODIUM', lastSavedAt: now };
      }
      const history = [...(state.medley.takdirHistory ?? [])];
      history[nextIndex] = action.cardId;
      return {
        ...state,
        screen: 'PLAYING',
        selectedGame: state.medley.queue[nextIndex],
        medley: {
          ...state.medley,
          currentIndex: nextIndex,
          activeTakdirCard: action.cardId,
          takdirHistory: history,
          pendingTakdirChoices: null,
          pendingTakdirPicker: null,
          lastRoundMeta: null,
        },
        lastRoundResult: null,
        lastSavedAt: now,
      };
    }
    case 'GO_PODIUM':
      return { ...state, screen: 'FINAL_PODIUM', lastSavedAt: now };
    case 'GO_HOME':
      return {
        ...state,
        screen: 'HOME',
        selectedGame: null,
        medley: null,
        lastRoundResult: null,
        lastSavedAt: now,
      };
    case 'RESET_SCORES':
      return {
        ...state,
        players: state.players.map((p) => ({ ...p, score: 0 })) as [Player, Player, Player],
        lastSavedAt: now,
      };
    case 'ADD_CUSTOM_PACK': {
      if (action.pack.isBuiltIn) return state;
      if (state.customPacks.some((p) => p.id === action.pack.id)) return state;
      const safePack: WordPack = { ...action.pack, isBuiltIn: false, schemaVersion: SCHEMA_VERSION };
      const customPacks = [...state.customPacks, safePack];
      const selectedPackIds = state.selectedPackIds.includes(safePack.id)
        ? state.selectedPackIds
        : [...state.selectedPackIds, safePack.id];
      return { ...state, customPacks, selectedPackIds, lastSavedAt: now };
    }
    case 'UPDATE_CUSTOM_PACK': {
      if (action.pack.isBuiltIn) return state;
      const target = state.customPacks.find((p) => p.id === action.pack.id);
      if (!target || target.isBuiltIn) return state;
      const safePack: WordPack = { ...action.pack, isBuiltIn: false, schemaVersion: SCHEMA_VERSION };
      const customPacks = state.customPacks.map((p) => (p.id === safePack.id ? safePack : p));
      return { ...state, customPacks, lastSavedAt: now };
    }
    case 'DELETE_CUSTOM_PACK': {
      const target = state.customPacks.find((p) => p.id === action.packId);
      if (!target || target.isBuiltIn) return state;
      const customPacks = state.customPacks.filter((p) => p.id !== action.packId);
      const remainingSelected = state.selectedPackIds.filter((id) => id !== action.packId);
      const selectedPackIds =
        remainingSelected.length > 0 ? remainingSelected : [DEFAULT_PACK_IDS[0]];
      return { ...state, customPacks, selectedPackIds, lastSavedAt: now };
    }
    case 'SET_SCREEN':
      return { ...state, screen: action.screen, lastSavedAt: now };
    default:
      return state;
  }
}

export interface SessionContextValue {
  state: SessionState;
  dispatch: React.Dispatch<SessionAction>;
  isPaused: boolean;
  storageError: string | null;
  clearStorageError: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  addCustomPack: (pack: WordPack) => boolean;
  updateCustomPack: (pack: WordPack) => boolean;
  deleteCustomPack: (packId: string) => boolean;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export const SessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(sessionReducer, undefined, loadPersistedState);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    soundEngine.configure(state.settings);
  }, [state.settings]);

  // Persist serializable snapshot (arrays & primitive timestamps only — zero Set/Map/Date)
  useEffect(() => {
    try {
      const snapshot: Partial<SessionState> = {
        schemaVersion: state.schemaVersion,
        players: state.players,
        difficultyFilter: state.difficultyFilter,
        selectedPackIds: state.selectedPackIds,
        turnOffset: state.turnOffset,
        settings: state.settings,
        customPacks: state.customPacks,
        medley: state.medley?.active ? state.medley : null,
        lastSavedAt: state.lastSavedAt,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      setStorageError(null);
    } catch (err) {
      const isQuota =
        err instanceof DOMException &&
        (err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          err.code === 22 ||
          err.code === 1014);
      setStorageError(
        isQuota
          ? 'Penyimpanan perangkat penuh. Hapus sebagian deck kustom untuk menyimpan perubahan.'
          : 'Gagal menyimpan progres di perangkat ini.'
      );
    }
  }, [
    state.schemaVersion,
    state.players,
    state.difficultyFilter,
    state.selectedPackIds,
    state.turnOffset,
    state.settings,
    state.customPacks,
    state.medley,
    state.lastSavedAt,
  ]);

  // Auto-pause whenever tab/app goes to background during active play
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && state.screen === 'PLAYING') {
        setIsPaused(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [state.screen]);

  // Idempotent back-button guard (never calls history.back() on unmount)
  useEffect(() => {
    if (state.screen !== 'PLAYING') {
      setIsPaused(false);
      return;
    }

    if (!window.history.state?.mbGuard) {
      window.history.pushState({ mbGuard: true }, '');
    }

    const handlePopState = () => {
      setIsPaused(true);
      if (!window.history.state?.mbGuard) {
        window.history.pushState({ mbGuard: true }, '');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [state.screen]);

  const addCustomPack = useCallback(
    (pack: WordPack): boolean => {
      if (pack.isBuiltIn || state.customPacks.some((p) => p.id === pack.id)) return false;
      dispatch({ type: 'ADD_CUSTOM_PACK', pack });
      return true;
    },
    [state.customPacks]
  );

  const updateCustomPack = useCallback(
    (pack: WordPack): boolean => {
      if (pack.isBuiltIn) return false;
      const existing = state.customPacks.find((p) => p.id === pack.id);
      if (!existing || existing.isBuiltIn) return false;
      dispatch({ type: 'UPDATE_CUSTOM_PACK', pack });
      return true;
    },
    [state.customPacks]
  );

  const deleteCustomPack = useCallback(
    (packId: string): boolean => {
      const existing = state.customPacks.find((p) => p.id === packId);
      if (!existing || existing.isBuiltIn) return false;
      dispatch({ type: 'DELETE_CUSTOM_PACK', packId });
      return true;
    },
    [state.customPacks]
  );

  const pauseGame = useCallback(() => setIsPaused(true), []);
  const resumeGame = useCallback(() => setIsPaused(false), []);
  const clearStorageError = useCallback(() => setStorageError(null), []);

  const value: SessionContextValue = {
    state,
    dispatch,
    isPaused,
    storageError,
    clearStorageError,
    pauseGame,
    resumeGame,
    addCustomPack,
    updateCustomPack,
    deleteCustomPack,
  };

  return React.createElement(SessionContext.Provider, { value }, children);
};

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
