import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { Direction, GameStatus, GridSize, Tile } from '../game/engine';
import { getLocale, type Language, type Translations } from '../i18n/translations';
import { TileView } from './TileView';

interface GameBoardProps {
  tiles: Tile[];
  gridSize: GridSize;
  status: GameStatus;
  score: number;
  moves: number;
  maxTile: number;
  lang: Language;
  t: Translations;
  disabled?: boolean;
  onMove: (direction: Direction) => void;
  onContinue: () => void;
  onRestart: () => void;
}

export function GameBoard({
  tiles,
  gridSize,
  status,
  score,
  moves,
  maxTile,
  lang,
  t,
  disabled = false,
  onMove,
  onContinue,
  onRestart,
}: GameBoardProps) {
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || status !== 'PLAYING') return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || !pointerStartRef.current || status !== 'PLAYING') return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    pointerStartRef.current = null;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 24;

    if (Math.max(absX, absY) < threshold) return;

    if (absX > absY) {
      onMove(dx > 0 ? 'right' : 'left');
    } else {
      onMove(dy > 0 ? 'down' : 'up');
    }
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const boardGap = gridSize === 5 ? '8px' : gridSize === 3 ? '14px' : '11px';
  const boardVars = {
    '--grid-size': gridSize,
    '--board-gap': boardGap,
  } as CSSProperties;

  const cellRadiusClass = gridSize === 5 ? 'rounded-lg' : 'rounded-xl';
  const locale = getLocale(lang);

  // Render merged source tiles underneath so they slide cleanly into the merge position
  const renderTiles: Array<{ tile: Tile; isUnderlay: boolean }> = [];
  for (const tile of tiles) {
    if (tile.mergedFrom) {
      renderTiles.push({ tile: tile.mergedFrom[0], isUnderlay: true });
      renderTiles.push({ tile: tile.mergedFrom[1], isUnderlay: true });
    }
    renderTiles.push({ tile, isUnderlay: false });
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      style={{ touchAction: 'none' }}
      className="relative aspect-square w-full max-w-[460px] select-none rounded-2xl bg-[#DCD8CF] p-3 shadow-[0_12px_36px_-12px_rgba(24,24,27,0.14)] ring-1 ring-black/5 transition-colors duration-200 dark:bg-[#1B1E25] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.55)] dark:ring-white/8 sm:p-3.5"
      role="application"
      aria-label={`2048 ${gridSize}x${gridSize}`}
    >
      <div className="relative h-full w-full" style={boardVars}>
        {/* Background static cells */}
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
            gap: boardGap,
          }}
        >
          {Array.from({ length: gridSize * gridSize }).map((_, idx) => (
            <div
              key={idx}
              className={`${cellRadiusClass} bg-[#CFCAC0] transition-colors duration-200 dark:bg-[#252932]`}
            />
          ))}
        </div>

        {/* Animated sliding tiles */}
        <div className="pointer-events-none absolute inset-0">
          {renderTiles.map(({ tile, isUnderlay }) => (
            <TileView
              key={tile.id}
              tile={tile}
              gridSize={gridSize}
              isUnderlay={isUnderlay}
            />
          ))}
        </div>
      </div>

      {/* Victory Overlay */}
      {status === 'VICTORY' && (
        <div
          className="animate-overlay-in absolute inset-0 z-40 flex flex-col items-center justify-center rounded-2xl bg-[#F4F3EF]/88 p-6 text-center backdrop-blur-md dark:bg-[#111317]/88"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-title"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-900 text-[#FACC15] shadow-md dark:bg-[#FACC15] dark:text-zinc-950">
            <Trophy className="h-6 w-6" />
          </div>
          <h2
            id="victory-title"
            className="font-display text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            {t.victoryTitle}
          </h2>
          <p className="mt-1.5 max-w-xs text-sm text-zinc-600 dark:text-zinc-400">
            {t.victorySummary(score, moves)}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white dark:focus-visible:outline-zinc-100"
            >
              {t.continuePlaying}
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition-colors duration-150 hover:bg-zinc-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              {t.newGame}
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {status === 'GAME_OVER' && (
        <div
          className="animate-overlay-in absolute inset-0 z-40 flex flex-col items-center justify-center rounded-2xl bg-[#F4F3EF]/88 p-6 text-center backdrop-blur-md dark:bg-[#111317]/88"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
        >
          <h2
            id="gameover-title"
            className="font-display text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            {t.gameOverTitle}
          </h2>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <span className="font-mono-num font-semibold text-zinc-900 dark:text-zinc-200">
              {score.toLocaleString(locale)} {t.pts}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.maxTile} {maxTile}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {moves} {moves <= 1 ? t.moveSingular : t.movePlural}
            </span>
          </div>
          <button
            type="button"
            onClick={onRestart}
            className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white dark:focus-visible:outline-zinc-100"
          >
            <RotateCcw className="h-4 w-4" />
            {t.playAgain}
          </button>
        </div>
      )}
    </div>
  );
}
