import type { CSSProperties } from 'react';
import type { GridSize, Tile } from '../game/engine';

interface TileViewProps {
  tile: Tile;
  gridSize: GridSize;
  isUnderlay?: boolean;
}

function getTileColors(value: number): string {
  switch (value) {
    case 2:
      return 'bg-white text-zinc-900 shadow-sm ring-1 ring-black/5 dark:bg-[#262A33] dark:text-zinc-100 dark:ring-white/8';
    case 4:
      return 'bg-[#EAE6DF] text-zinc-900 shadow-sm ring-1 ring-black/5 dark:bg-[#323744] dark:text-zinc-100 dark:ring-white/8';
    case 8:
      return 'bg-[#F3CE9A] text-zinc-900 shadow-sm dark:bg-[#B45309] dark:text-white';
    case 16:
      return 'bg-[#EB9F68] text-zinc-900 shadow-sm dark:bg-[#C2410C] dark:text-white';
    case 32:
      return 'bg-[#C83E2B] text-white shadow-sm dark:bg-[#B91C1C] dark:text-white';
    case 64:
      return 'bg-[#9E2216] text-white shadow-md dark:bg-[#991B1B] dark:text-white';
    case 128:
      return 'bg-[#E9C455] text-zinc-950 shadow-md dark:bg-[#EAB308] dark:text-zinc-950';
    case 256:
      return 'bg-[#DFB02D] text-zinc-950 shadow-md dark:bg-[#FACC15] dark:text-zinc-950';
    case 512:
      return 'bg-[#1F7A62] text-white shadow-md dark:bg-[#047857] dark:text-white';
    case 1024:
      return 'bg-[#1D4ED8] text-white shadow-lg dark:bg-[#2563EB] dark:text-white';
    case 2048:
      return 'bg-zinc-900 text-[#FACC15] shadow-lg ring-2 ring-[#FACC15]/40 dark:bg-[#FEF08A] dark:text-zinc-950 dark:ring-white/30';
    default:
      return 'bg-[#4338CA] text-white shadow-lg dark:bg-[#4F46E5] dark:text-white';
  }
}

function getFontSizeClass(value: number, gridSize: GridSize): string {
  const digits = String(value).length;

  if (gridSize === 5) {
    if (digits <= 2) return 'text-2xl sm:text-3xl';
    if (digits === 3) return 'text-xl sm:text-2xl';
    if (digits === 4) return 'text-base sm:text-xl';
    return 'text-sm sm:text-base';
  }

  if (gridSize === 3) {
    if (digits <= 2) return 'text-4xl sm:text-5xl';
    if (digits === 3) return 'text-3xl sm:text-4xl';
    if (digits === 4) return 'text-2xl sm:text-3xl';
    return 'text-xl sm:text-2xl';
  }

  // Classic 4x4
  if (digits <= 2) return 'text-3xl sm:text-4xl';
  if (digits === 3) return 'text-2xl sm:text-3xl';
  if (digits === 4) return 'text-xl sm:text-2xl';
  return 'text-base sm:text-xl';
}

export function TileView({ tile, gridSize, isUnderlay = false }: TileViewProps) {
  const positionStyle: CSSProperties = {
    width: 'calc((100% - (var(--grid-size) - 1) * var(--board-gap)) / var(--grid-size))',
    height: 'calc((100% - (var(--grid-size) - 1) * var(--board-gap)) / var(--grid-size))',
    transform: `translate3d(calc(${tile.col} * (100% + var(--board-gap))), calc(${tile.row} * (100% + var(--board-gap))), 0)`,
    transition: 'transform 135ms cubic-bezier(0.16, 1, 0.3, 1)',
    zIndex: isUnderlay ? 10 : tile.mergedFrom ? 25 : 20,
  };

  const animClass = !isUnderlay
    ? tile.mergedFrom
      ? 'animate-tile-merge'
      : tile.isNew
        ? 'animate-tile-spawn'
        : ''
    : '';

  const colorClasses = getTileColors(tile.value);
  const fontClasses = getFontSizeClass(tile.value, gridSize);
  const radiusClass = gridSize === 5 ? 'rounded-lg' : 'rounded-xl';

  return (
    <div
      style={positionStyle}
      className="pointer-events-none absolute top-0 left-0 will-change-transform"
      aria-hidden={isUnderlay}
    >
      <div
        className={`font-display flex h-full w-full items-center justify-center font-extrabold tracking-tight select-none tabular-nums ${radiusClass} ${colorClasses} ${fontClasses} ${animClass}`}
      >
        {tile.value}
      </div>
    </div>
  );
}
