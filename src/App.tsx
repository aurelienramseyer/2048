import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Undo2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameBoard } from './components/GameBoard';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { PlayerSetupModal } from './components/PlayerSetupModal';
import {
  getPlayerBestForGrid,
  recordPlayerScore,
  type PlayerProfile,
} from './firebase/leaderboard';
import {
  createInitialBoard,
  getMaxTileValue,
  hasAvailableMoves,
  moveBoard,
  stripTransientFlags,
  syncTileIdCounter,
  type Direction,
  type GameSnapshot,
  type GameStatus,
  type GridSize,
  type Tile,
} from './game/engine';
import { soundEngine } from './game/sound';
import { getLocale, TRANSLATIONS, type Language } from './i18n/translations';

const STORAGE_KEY = 'puzzle_2048_state_v2';
const MAX_UNDO_STEPS = 25;
const GRID_SIZES: GridSize[] = [3, 4, 5];
const LANGUAGES: Language[] = ['fr', 'en', 'de'];

interface BoardState {
  tiles: Tile[];
  score: number;
  moves: number;
  hasWon: boolean;
  wonAcknowledged: boolean;
  undoStack: GameSnapshot[];
  lastSavedScore: number;
  gameCounted: boolean;
}

interface PersistedPreferences {
  gridSize: GridSize;
  language: Language;
  soundEnabled: boolean;
  darkMode: boolean;
  activePlayer: PlayerProfile | null;
  bestScores: Record<GridSize, number>;
  boards: Partial<Record<GridSize, BoardState>>;
}

interface FloatingScore {
  id: number;
  amount: number;
}

function createFreshBoardState(size: GridSize): BoardState {
  return {
    tiles: createInitialBoard(size),
    score: 0,
    moves: 0,
    hasWon: false,
    wonAcknowledged: false,
    undoStack: [],
    lastSavedScore: 0,
    gameCounted: false,
  };
}

function detectDefaultLanguage(): Language {
  if (typeof navigator === 'undefined') return 'fr';
  const lang = navigator.language.slice(0, 2).toLowerCase();
  if (lang === 'de') return 'de';
  if (lang === 'en') return 'en';
  return 'fr';
}

function loadInitialState(): PersistedPreferences {
  const defaultBest: Record<GridSize, number> = { 3: 0, 4: 0, 5: 0 };
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const defaultLang = detectDefaultLanguage();

  if (typeof window === 'undefined') {
    return {
      gridSize: 4,
      language: defaultLang,
      soundEnabled: true,
      darkMode: false,
      activePlayer: null,
      bestScores: defaultBest,
      boards: { 4: createFreshBoardState(4) },
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        gridSize: 4,
        language: defaultLang,
        soundEnabled: true,
        darkMode: prefersDark,
        activePlayer: null,
        bestScores: defaultBest,
        boards: { 4: createFreshBoardState(4) },
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
    const gridSize: GridSize =
      parsed.gridSize === 3 || parsed.gridSize === 4 || parsed.gridSize === 5
        ? parsed.gridSize
        : 4;
    const language: Language =
      parsed.language === 'fr' ||
      parsed.language === 'en' ||
      parsed.language === 'de'
        ? parsed.language
        : defaultLang;

    const boards: Partial<Record<GridSize, BoardState>> = {};
    if (parsed.boards) {
      for (const s of GRID_SIZES) {
        const b = parsed.boards[s];
        if (b && Array.isArray(b.tiles) && b.tiles.length > 0) {
          const cleanTiles = stripTransientFlags(b.tiles);
          syncTileIdCounter(cleanTiles);
          boards[s] = {
            tiles: cleanTiles,
            score: typeof b.score === 'number' ? b.score : 0,
            moves: typeof b.moves === 'number' ? b.moves : 0,
            hasWon: Boolean(b.hasWon),
            wonAcknowledged: Boolean(b.wonAcknowledged),
            undoStack: Array.isArray(b.undoStack) ? b.undoStack : [],
            lastSavedScore:
              typeof b.lastSavedScore === 'number' ? b.lastSavedScore : 0,
            gameCounted: Boolean(b.gameCounted),
          };
        }
      }
    }

    if (!boards[gridSize]) {
      boards[gridSize] = createFreshBoardState(gridSize);
    }

    return {
      gridSize,
      language,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      darkMode:
        typeof parsed.darkMode === 'boolean' ? parsed.darkMode : prefersDark,
      activePlayer:
        parsed.activePlayer &&
        typeof parsed.activePlayer.id === 'string' &&
        typeof parsed.activePlayer.displayName === 'string'
          ? parsed.activePlayer
          : null,
      bestScores: {
        3: parsed.bestScores?.[3] ?? 0,
        4: parsed.bestScores?.[4] ?? 0,
        5: parsed.bestScores?.[5] ?? 0,
      },
      boards,
    };
  } catch {
    return {
      gridSize: 4,
      language: defaultLang,
      soundEnabled: true,
      darkMode: prefersDark,
      activePlayer: null,
      bestScores: defaultBest,
      boards: { 4: createFreshBoardState(4) },
    };
  }
}

export default function App() {
  const initialRef = useRef<PersistedPreferences | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialState();
  }

  const [gridSize, setGridSize] = useState<GridSize>(
    initialRef.current.gridSize
  );
  const [language, setLanguage] = useState<Language>(
    initialRef.current.language
  );
  const [boards, setBoards] = useState<Partial<Record<GridSize, BoardState>>>(
    initialRef.current.boards
  );
  const [bestScores, setBestScores] = useState<Record<GridSize, number>>(
    initialRef.current.bestScores
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    initialRef.current.soundEnabled
  );
  const [darkMode, setDarkMode] = useState<boolean>(
    initialRef.current.darkMode
  );
  const [activePlayer, setActivePlayer] = useState<PlayerProfile | null>(
    initialRef.current.activePlayer
  );
  const [playerModalOpen, setPlayerModalOpen] = useState<boolean>(
    !initialRef.current.activePlayer
  );
  const [savingScore, setSavingScore] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [floatingScores, setFloatingScores] = useState<FloatingScore[]>([]);
  const floatIdRef = useRef(1);

  const t = TRANSLATIONS[language];
  const locale = getLocale(language);

  const currentBoard = useMemo<BoardState>(() => {
    return boards[gridSize] ?? createFreshBoardState(gridSize);
  }, [boards, gridSize]);

  const status = useMemo<GameStatus>(() => {
    if (currentBoard.hasWon && !currentBoard.wonAcknowledged) {
      return 'VICTORY';
    }
    if (!hasAvailableMoves(currentBoard.tiles, gridSize)) {
      return 'GAME_OVER';
    }
    return 'PLAYING';
  }, [currentBoard, gridSize]);

  const maxTile = useMemo(
    () => getMaxTileValue(currentBoard.tiles),
    [currentBoard.tiles]
  );

  // Sync dark mode and document language
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Persist state to localStorage
  useEffect(() => {
    try {
      const sanitizedBoards: Partial<Record<GridSize, BoardState>> = {};
      for (const s of GRID_SIZES) {
        const b = boards[s];
        if (b) {
          sanitizedBoards[s] = {
            ...b,
            tiles: stripTransientFlags(b.tiles),
          };
        }
      }
      const payload: PersistedPreferences = {
        gridSize,
        language,
        soundEnabled,
        darkMode,
        activePlayer,
        bestScores,
        boards: sanitizedBoards,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage restriction errors
    }
  }, [
    gridSize,
    language,
    soundEnabled,
    darkMode,
    activePlayer,
    bestScores,
    boards,
  ]);

  const pushFloatingScore = useCallback((amount: number) => {
    if (amount <= 0) return;
    const id = floatIdRef.current++;
    setFloatingScores((prev) => [...prev.slice(-3), { id, amount }]);
    window.setTimeout(() => {
      setFloatingScores((prev) => prev.filter((item) => item.id !== id));
    }, 760);
  }, []);

  const boardsRef = useRef(boards);
  boardsRef.current = boards;

  const activePlayerRef = useRef(activePlayer);
  activePlayerRef.current = activePlayer;

  const saveScoreToCloud = useCallback(
    async (
      targetSize: GridSize,
      boardSnapshot: BoardState,
      playerSnapshot: PlayerProfile | null
    ) => {
      if (!playerSnapshot || boardSnapshot.score <= 0) return;
      if (boardSnapshot.score <= boardSnapshot.lastSavedScore) return;

      setSavingScore(true);
      setSaveError(null);
      try {
        const updatedPlayer = await recordPlayerScore({
          player: playerSnapshot,
          gridSize: targetSize,
          score: boardSnapshot.score,
          maxTile: getMaxTileValue(boardSnapshot.tiles),
          moves: Math.max(1, boardSnapshot.moves),
          incrementGamesPlayed: !boardSnapshot.gameCounted,
        });
        setActivePlayer(updatedPlayer);
        setBoards((prev) => {
          const current = prev[targetSize];
          if (!current) return prev;
          return {
            ...prev,
            [targetSize]: {
              ...current,
              lastSavedScore: Math.max(
                current.lastSavedScore,
                boardSnapshot.score
              ),
              gameCounted: true,
            },
          };
        });
      } catch {
        setSaveError(t.offlineOrError);
      } finally {
        setSavingScore(false);
      }
    },
    [t.offlineOrError]
  );

  const handleMove = useCallback(
    (direction: Direction) => {
      if (playerModalOpen || !activePlayerRef.current) return;

      const active =
        boardsRef.current[gridSize] ?? createFreshBoardState(gridSize);
      if (active.hasWon && !active.wonAcknowledged) return;
      if (!hasAvailableMoves(active.tiles, gridSize)) return;

      const result = moveBoard(active.tiles, gridSize, direction);
      if (!result.moved) return;

      const nextScore = active.score + result.scoreGained;
      const nextHasWon = active.hasWon || result.reached2048;

      const snapshot: GameSnapshot = {
        tiles: stripTransientFlags(active.tiles),
        score: active.score,
        moves: active.moves,
        hasWon: active.hasWon,
        wonAcknowledged: active.wonAcknowledged,
      };

      const nextUndoStack = [
        ...active.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
        snapshot,
      ];

      if (result.scoreGained > 0) {
        pushFloatingScore(result.scoreGained);
      }

      if (!active.hasWon && result.reached2048) {
        soundEngine.playVictory();
      } else if (result.gameOver) {
        soundEngine.playGameOver();
      } else if (result.mergedValues.length > 0) {
        soundEngine.playMerge(Math.max(...result.mergedValues));
      } else {
        soundEngine.playSlide();
      }

      setBestScores((prevBest) => {
        if (nextScore <= prevBest[gridSize]) return prevBest;
        return { ...prevBest, [gridSize]: nextScore };
      });

      const nextBoard: BoardState = {
        tiles: result.tiles,
        score: nextScore,
        moves: active.moves + 1,
        hasWon: nextHasWon,
        wonAcknowledged: active.wonAcknowledged,
        undoStack: nextUndoStack,
        lastSavedScore: active.lastSavedScore,
        gameCounted: active.gameCounted,
      };

      setBoards((prevBoards) => ({
        ...prevBoards,
        [gridSize]: nextBoard,
      }));

      // Automatically record high score when reaching 2048 for the first time or on Game Over
      if ((!active.hasWon && result.reached2048) || result.gameOver) {
        void saveScoreToCloud(gridSize, nextBoard, activePlayerRef.current);
      }
    },
    [gridSize, playerModalOpen, pushFloatingScore, saveScoreToCloud]
  );

  const handleUndo = useCallback(() => {
    if (playerModalOpen) return;
    setBoards((prevBoards) => {
      const active = prevBoards[gridSize];
      if (!active || active.undoStack.length === 0) return prevBoards;

      const previous = active.undoStack[active.undoStack.length - 1];
      return {
        ...prevBoards,
        [gridSize]: {
          ...active,
          tiles: previous.tiles,
          score: previous.score,
          moves: previous.moves,
          hasWon: previous.hasWon,
          wonAcknowledged: previous.wonAcknowledged,
          undoStack: active.undoStack.slice(0, -1),
        },
      };
    });
  }, [gridSize, playerModalOpen]);

  const handleRestart = useCallback(() => {
    const active = boardsRef.current[gridSize];
    if (active && active.score > active.lastSavedScore && activePlayerRef.current) {
      void saveScoreToCloud(gridSize, active, activePlayerRef.current);
    }
    setSaveError(null);
    setBoards((prevBoards) => ({
      ...prevBoards,
      [gridSize]: createFreshBoardState(gridSize),
    }));
  }, [gridSize, saveScoreToCloud]);

  const handleContinue = useCallback(() => {
    setBoards((prevBoards) => {
      const active = prevBoards[gridSize];
      if (!active) return prevBoards;
      return {
        ...prevBoards,
        [gridSize]: {
          ...active,
          wonAcknowledged: true,
        },
      };
    });
  }, [gridSize]);

  const handleGridSizeChange = useCallback((nextSize: GridSize) => {
    setGridSize(nextSize);
    setBoards((prevBoards) => {
      if (prevBoards[nextSize]) return prevBoards;
      return {
        ...prevBoards,
        [nextSize]: createFreshBoardState(nextSize),
      };
    });
  }, []);

  const handleSelectPlayer = useCallback(
    (selected: PlayerProfile) => {
      const prevPlayer = activePlayerRef.current;
      const activeBoard = boardsRef.current[gridSize];

      // Save unsaved score of previous player if they are switching to another player
      if (
        prevPlayer &&
        prevPlayer.id !== selected.id &&
        activeBoard &&
        activeBoard.score > activeBoard.lastSavedScore
      ) {
        void saveScoreToCloud(gridSize, activeBoard, prevPlayer);
      }

      // Reset board when switching to a different player so each player starts fresh
      if (prevPlayer && prevPlayer.id !== selected.id) {
        setBoards({ [gridSize]: createFreshBoardState(gridSize) });
      }

      setActivePlayer(selected);
      setPlayerModalOpen(false);
      setSaveError(null);
    },
    [gridSize, saveScoreToCloud]
  );

  // Keyboard navigation (disabled when player modal is open or focus is in an input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (playerModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if (e.altKey) return;

      const key = e.key.toLowerCase();
      let direction: Direction | null = null;

      switch (e.key) {
        case 'ArrowUp':
          direction = 'up';
          break;
        case 'ArrowDown':
          direction = 'down';
          break;
        case 'ArrowLeft':
          direction = 'left';
          break;
        case 'ArrowRight':
          direction = 'right';
          break;
      }

      if (!direction) {
        if (key === 'w' || key === 'z') direction = 'up';
        else if (key === 's') direction = 'down';
        else if (key === 'a' || key === 'q') direction = 'left';
        else if (key === 'd') direction = 'right';
      }

      if (direction) {
        e.preventDefault();
        handleMove(direction);
        return;
      }

      if (key === 'u' || e.key === 'Backspace') {
        e.preventDefault();
        handleUndo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, handleUndo, playerModalOpen]);

  const playerCloudBest = activePlayer
    ? getPlayerBestForGrid(activePlayer, gridSize)
    : 0;
  const bestScore = Math.max(
    bestScores[gridSize] ?? 0,
    playerCloudBest,
    currentBoard.score
  );
  const canUndo = currentBoard.undoStack.length > 0;
  const hasUnsavedScore =
    Boolean(activePlayer) &&
    currentBoard.score > 0 &&
    currentBoard.score > currentBoard.lastSavedScore;
  const isScoreSaved =
    Boolean(activePlayer) &&
    currentBoard.score > 0 &&
    currentBoard.score <= currentBoard.lastSavedScore;

  return (
    <div className="min-h-screen w-full px-3.5 py-3 sm:px-6 sm:py-6 lg:py-10">
      <div className="mx-auto w-full max-w-[460px] lg:max-w-[880px]">
        <main className="lg:grid lg:grid-cols-[320px_460px] lg:items-start lg:justify-between lg:gap-12">
          {/* Control & HUD Panel */}
          <section className="mb-3 flex flex-col lg:mb-0">
            {/* Top Row: Compact Title on Mobile + Language & Utility Controls */}
            <div className="flex items-center justify-between gap-2 pb-2.5 lg:pb-4">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50 lg:hidden">
                2048
              </h1>

              <div
                className="flex items-center gap-0.5 rounded-xl bg-[#E7E4DC] p-0.5 dark:bg-[#1B1E25] lg:gap-1 lg:p-1"
                role="group"
                aria-label="Language"
              >
                {LANGUAGES.map((langCode) => {
                  const isActive = language === langCode;
                  return (
                    <button
                      key={langCode}
                      type="button"
                      onClick={() => setLanguage(langCode)}
                      aria-pressed={isActive}
                      className={`min-h-[28px] cursor-pointer whitespace-nowrap rounded-lg px-2 py-0.5 text-[11px] font-semibold uppercase transition-colors lg:min-h-[30px] lg:px-2.5 lg:text-xs ${
                        isActive
                          ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {langCode}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 lg:gap-2">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((prev) => !prev)}
                  aria-label={soundEnabled ? t.soundMute : t.soundUnmute}
                  title={soundEnabled ? t.soundMute : t.soundUnmute}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-zinc-800 dark:bg-[#1B1E25] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:outline-zinc-100 lg:h-9 lg:w-9"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode((prev) => !prev)}
                  aria-label={darkMode ? t.themeLight : t.themeDark}
                  title={darkMode ? t.themeLight : t.themeDark}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-zinc-800 dark:bg-[#1B1E25] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:outline-zinc-100 lg:h-9 lg:w-9"
                >
                  {darkMode ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Desktop Header Title */}
            <div className="hidden lg:block">
              <h1 className="font-display text-[54px] leading-none font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                2048
              </h1>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                {t.appSubtitle}
              </p>
            </div>

            {/* Active Player Banner (single-line compact on mobile) */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-1.5 dark:border-zinc-800 dark:bg-[#1B1E25] lg:mt-4 lg:px-3.5 lg:py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <User className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400 lg:h-4 lg:w-4" />
                <div className="min-w-0">
                  <div className="hidden text-[11px] font-medium text-zinc-500 dark:text-zinc-400 lg:block">
                    {t.currentPlayerLabel}
                  </div>
                  <div className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100 lg:text-sm">
                    {activePlayer ? activePlayer.displayName : '—'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlayerModalOpen(true)}
                className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white lg:px-2.5 lg:py-1.5"
              >
                {t.switchPlayer}
              </button>
            </div>

            {/* Score & Best cards */}
            <div className="mt-2 grid grid-cols-2 gap-2 lg:mt-3 lg:gap-3">
              <div className="relative rounded-xl border border-zinc-200/90 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-[#1B1E25] lg:px-4 lg:py-3">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 lg:text-xs">
                  {t.score}
                </div>
                <div className="font-mono-num text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 lg:mt-0.5 lg:text-2xl">
                  {currentBoard.score.toLocaleString(locale)}
                </div>
                {floatingScores.map((item) => (
                  <span
                    key={item.id}
                    aria-hidden="true"
                    className="font-mono-num animate-score-float pointer-events-none absolute top-2 right-2.5 text-xs font-bold text-amber-700 dark:text-amber-400 lg:top-2.5 lg:right-3 lg:text-sm"
                  >
                    +{item.amount}
                  </span>
                ))}
              </div>

              <div className="rounded-xl border border-zinc-200/90 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-[#1B1E25] lg:px-4 lg:py-3">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 lg:text-xs">
                  {t.best}
                </div>
                <div className="font-mono-num text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 lg:mt-0.5 lg:text-2xl">
                  {bestScore.toLocaleString(locale)}
                </div>
              </div>
            </div>

            {/* Desktop run metadata */}
            <div className="mt-3 hidden items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 lg:flex">
              <span className="font-mono-num">
                {currentBoard.moves}{' '}
                {currentBoard.moves <= 1 ? t.moveSingular : t.movePlural}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {t.maxTile} {maxTile}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.gridLabel} {gridSize}×{gridSize}
              </span>
            </div>

            {/* Primary Actions (+ inline save icon on mobile) */}
            <div className="mt-2 flex items-center gap-2 lg:mt-4 lg:flex-wrap lg:gap-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition-all duration-150 hover:bg-zinc-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white dark:focus-visible:outline-zinc-100 lg:min-h-[42px] lg:gap-2 lg:px-4 lg:py-2 lg:text-sm"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0 lg:h-4 lg:w-4" />
                {t.newGame}
              </button>

              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-all duration-150 hover:bg-zinc-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-zinc-800 dark:bg-[#1B1E25] dark:text-zinc-200 dark:hover:bg-zinc-800 dark:disabled:hover:bg-[#1B1E25] dark:focus-visible:outline-zinc-100 lg:min-h-[42px] lg:px-4 lg:py-2 lg:text-sm"
                title={t.undoHint}
              >
                <Undo2 className="h-3.5 w-3.5 shrink-0 lg:h-4 lg:w-4" />
                {t.undo}
              </button>

              {activePlayer && currentBoard.score > 0 && (
                <button
                  type="button"
                  disabled={!hasUnsavedScore || savingScore}
                  onClick={() =>
                    void saveScoreToCloud(gridSize, currentBoard, activePlayer)
                  }
                  title={isScoreSaved ? t.scoreSaved : t.saveScore}
                  aria-label={isScoreSaved ? t.scoreSaved : t.saveScore}
                  className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors lg:hidden ${
                    isScoreSaved
                      ? 'border-emerald-300/70 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#1B1E25] dark:text-zinc-200 dark:hover:bg-zinc-800'
                  } disabled:cursor-default`}
                >
                  {isScoreSaved ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Save className="h-3.5 w-3.5 shrink-0" />
                  )}
                </button>
              )}
            </div>

            {/* Desktop Full-Width High Score Save Button */}
            {activePlayer && currentBoard.score > 0 && (
              <button
                type="button"
                disabled={!hasUnsavedScore || savingScore}
                onClick={() =>
                  void saveScoreToCloud(gridSize, currentBoard, activePlayer)
                }
                className={`mt-2.5 hidden min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-semibold transition-colors lg:inline-flex ${
                  isScoreSaved
                    ? 'border-emerald-300/70 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#1B1E25] dark:text-zinc-200 dark:hover:bg-zinc-800'
                } disabled:cursor-default`}
              >
                {isScoreSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    {t.scoreSaved}
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5 shrink-0" />
                    {savingScore ? t.savingScore : t.saveScore}
                  </>
                )}
              </button>
            )}

            {saveError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                {saveError}
              </p>
            )}

            {/* Mobile combined metadata + format bar / Desktop format bar */}
            <div className="mt-2 flex items-center justify-between gap-2 lg:mt-3">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 lg:hidden">
                <span className="font-mono-num">
                  {currentBoard.moves}{' '}
                  {currentBoard.moves <= 1 ? t.moveSingular : t.movePlural}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">Max {maxTile}</span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#E7E4DC] p-0.5 dark:bg-[#1B1E25] lg:w-full lg:gap-3 lg:p-1">
                <span className="hidden pl-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 lg:inline">
                  {t.formatLabel}
                </span>
                <div
                  className="flex items-center gap-0.5 lg:gap-1"
                  role="group"
                  aria-label={t.formatLabel}
                >
                  {GRID_SIZES.map((size) => {
                    const isActive = gridSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => handleGridSizeChange(size)}
                        aria-pressed={isActive}
                        className={`min-h-[28px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100 lg:min-h-[34px] lg:px-3 lg:py-1 lg:text-xs ${
                          isActive
                            ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                        }`}
                      >
                        {size}×{size}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Desktop instructions */}
            <p className="mt-5 hidden border-t border-zinc-200/80 pt-4 text-xs leading-relaxed text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400 lg:block">
              {t.desktopInstructions}
            </p>
          </section>

          {/* Dominant Visual Anchor: 2048 Board */}
          <section className="flex flex-col items-center">
            <GameBoard
              tiles={currentBoard.tiles}
              gridSize={gridSize}
              status={status}
              score={currentBoard.score}
              moves={currentBoard.moves}
              maxTile={maxTile}
              lang={language}
              t={t}
              disabled={playerModalOpen || !activePlayer}
              onMove={handleMove}
              onContinue={handleContinue}
              onRestart={handleRestart}
            />

            <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400 lg:hidden">
              {t.mobileInstructions}
            </p>
          </section>
        </main>

        {/* Live Shared High Scores Leaderboard */}
        <LeaderboardPanel
          gridSize={gridSize}
          activePlayer={activePlayer}
          lang={language}
          t={t}
        />
      </div>

      {/* Player Entry / Search Modal */}
      <PlayerSetupModal
        isOpen={playerModalOpen}
        canClose={Boolean(activePlayer)}
        activePlayer={activePlayer}
        gridSize={gridSize}
        lang={language}
        t={t}
        onChangeLanguage={setLanguage}
        onSelectPlayer={handleSelectPlayer}
        onClose={() => setPlayerModalOpen(false)}
      />
    </div>
  );
}
