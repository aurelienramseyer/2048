export type Direction = 'up' | 'down' | 'left' | 'right';

export type GridSize = 3 | 4 | 5;

export interface Position {
  row: number;
  col: number;
}

export interface Tile {
  id: number;
  value: number;
  row: number;
  col: number;
  isNew?: boolean;
  mergedFrom?: [Tile, Tile];
}

export interface GameSnapshot {
  tiles: Tile[];
  score: number;
  moves: number;
  hasWon: boolean;
  wonAcknowledged: boolean;
}

export type GameStatus = 'PLAYING' | 'VICTORY' | 'GAME_OVER';

let nextTileId = 1;

export function syncTileIdCounter(tiles: Tile[]): void {
  let maxId = 0;
  for (const t of tiles) {
    if (t.id > maxId) maxId = t.id;
    if (t.mergedFrom) {
      for (const m of t.mergedFrom) {
        if (m.id > maxId) maxId = m.id;
      }
    }
  }
  if (maxId >= nextTileId) {
    nextTileId = maxId + 1;
  }
}

function createTile(row: number, col: number, value: number, isNew = false): Tile {
  return {
    id: nextTileId++,
    value,
    row,
    col,
    isNew,
  };
}

export function stripTransientFlags(tiles: Tile[]): Tile[] {
  return tiles.map((t) => ({
    id: t.id,
    value: t.value,
    row: t.row,
    col: t.col,
  }));
}

export function getEmptyCells(tiles: Tile[], size: GridSize): Position[] {
  const occupied = new Set<string>();
  for (const tile of tiles) {
    occupied.add(`${tile.row},${tile.col}`);
  }
  const empty: Position[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!occupied.has(`${row},${col}`)) {
        empty.push({ row, col });
      }
    }
  }
  return empty;
}

export function spawnRandomTile(tiles: Tile[], size: GridSize): Tile | null {
  const empty = getEmptyCells(tiles, size);
  if (empty.length === 0) return null;
  const pos = empty[Math.floor(Math.random() * empty.length)];
  const value = Math.random() < 0.9 ? 2 : 4;
  return createTile(pos.row, pos.col, value, true);
}

export function createInitialBoard(size: GridSize): Tile[] {
  const tiles: Tile[] = [];
  const first = spawnRandomTile(tiles, size);
  if (first) tiles.push(first);
  const second = spawnRandomTile(tiles, size);
  if (second) tiles.push(second);
  return tiles;
}

export function hasAvailableMoves(tiles: Tile[], size: GridSize): boolean {
  if (tiles.length < size * size) return true;

  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  for (const t of tiles) {
    grid[t.row][t.col] = t.value;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = grid[r][c];
      if (r + 1 < size && grid[r + 1][c] === val) return true;
      if (c + 1 < size && grid[r][c + 1] === val) return true;
    }
  }
  return false;
}

export function getMaxTileValue(tiles: Tile[]): number {
  let max = 0;
  for (const t of tiles) {
    if (t.value > max) max = t.value;
  }
  return max;
}

export interface MoveResult {
  moved: boolean;
  tiles: Tile[];
  scoreGained: number;
  mergedValues: number[];
  reached2048: boolean;
  gameOver: boolean;
}

export function moveBoard(
  currentTiles: Tile[],
  size: GridSize,
  direction: Direction
): MoveResult {
  const cleanTiles = stripTransientFlags(currentTiles);

  const grid: (Tile | null)[][] = Array.from({ length: size }, () =>
    Array(size).fill(null)
  );
  for (const t of cleanTiles) {
    grid[t.row][t.col] = t;
  }

  const nextTiles: Tile[] = [];
  const mergedValues: number[] = [];
  let moved = false;
  let scoreGained = 0;

  // Traverse lines in the direction of movement so merges resolve front-to-back
  const processLine = (coords: Position[]) => {
    const lineTiles: Tile[] = [];
    for (const pos of coords) {
      const t = grid[pos.row][pos.col];
      if (t) lineTiles.push(t);
    }

    let targetIdx = 0;
    let i = 0;
    while (i < lineTiles.length) {
      const targetPos = coords[targetIdx];
      const current = lineTiles[i];
      const next = i + 1 < lineTiles.length ? lineTiles[i + 1] : null;

      if (next && current.value === next.value) {
        const mergedValue = current.value * 2;
        const movedCurrent: Tile = {
          ...current,
          row: targetPos.row,
          col: targetPos.col,
        };
        const movedNext: Tile = {
          ...next,
          row: targetPos.row,
          col: targetPos.col,
        };
        const mergedTile: Tile = {
          id: nextTileId++,
          value: mergedValue,
          row: targetPos.row,
          col: targetPos.col,
          mergedFrom: [movedCurrent, movedNext],
        };
        nextTiles.push(mergedTile);
        scoreGained += mergedValue;
        mergedValues.push(mergedValue);
        moved = true;
        targetIdx++;
        i += 2;
      } else {
        if (current.row !== targetPos.row || current.col !== targetPos.col) {
          moved = true;
        }
        nextTiles.push({
          ...current,
          row: targetPos.row,
          col: targetPos.col,
        });
        targetIdx++;
        i += 1;
      }
    }
  };

  for (let i = 0; i < size; i++) {
    const coords: Position[] = [];
    for (let j = 0; j < size; j++) {
      switch (direction) {
        case 'left':
          coords.push({ row: i, col: j });
          break;
        case 'right':
          coords.push({ row: i, col: size - 1 - j });
          break;
        case 'up':
          coords.push({ row: j, col: i });
          break;
        case 'down':
          coords.push({ row: size - 1 - j, col: i });
          break;
      }
    }
    processLine(coords);
  }

  if (!moved) {
    return {
      moved: false,
      tiles: currentTiles,
      scoreGained: 0,
      mergedValues: [],
      reached2048: false,
      gameOver: false,
    };
  }

  const spawned = spawnRandomTile(nextTiles, size);
  if (spawned) {
    nextTiles.push(spawned);
  }

  const reached2048 = nextTiles.some((t) => t.value >= 2048);
  const gameOver = !hasAvailableMoves(nextTiles, size);

  return {
    moved: true,
    tiles: nextTiles,
    scoreGained,
    mergedValues,
    reached2048,
    gameOver,
  };
}
