import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { GridSize } from '../game/engine';
import { db, handleFirestoreError, OperationType } from './client';

export interface PlayerProfile {
  id: string;
  displayName: string;
  nameLower: string;
  bestScore3: number;
  bestScore4: number;
  bestScore5: number;
  gamesPlayed: number;
}

export interface HighScoreEntry {
  id: string;
  playerId: string;
  playerName: string;
  gridSize: GridSize;
  score: number;
  maxTile: number;
  moves: number;
  createdAtMs: number;
}

export function sanitizeNickname(raw: string): string {
  return raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
}

export function isValidNickname(name: string): boolean {
  const clean = sanitizeNickname(name);
  return clean.length >= 2 && clean.length <= 20 && !/[\r\n\t<>]/.test(clean);
}

/**
 * Deterministic document ID matching ^[a-zA-Z0-9_-]+$ so the same
 * case-insensitive pseudonym always resolves to the same Player record.
 */
export function makePlayerId(rawName: string): string {
  const normalized = sanitizeNickname(rawName).toLowerCase();
  let slug = normalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!slug) slug = 'player';
  if (slug.length > 24) slug = slug.slice(0, 24);

  // Deterministic FNV-1a 32-bit hash to avoid collisions between accented variants
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hexHash = (hash >>> 0).toString(16).padStart(8, '0');
  return `p_${slug}_${hexHash}`;
}

function getBestFieldForGrid(
  gridSize: GridSize
): 'bestScore3' | 'bestScore4' | 'bestScore5' {
  if (gridSize === 3) return 'bestScore3';
  if (gridSize === 5) return 'bestScore5';
  return 'bestScore4';
}

export function getPlayerBestForGrid(
  player: PlayerProfile,
  gridSize: GridSize
): number {
  if (gridSize === 3) return player.bestScore3;
  if (gridSize === 5) return player.bestScore5;
  return player.bestScore4;
}

function mapPlayerDoc(id: string, data: Record<string, unknown>): PlayerProfile {
  return {
    id,
    displayName: String(data.displayName ?? ''),
    nameLower: String(data.nameLower ?? ''),
    bestScore3: typeof data.bestScore3 === 'number' ? data.bestScore3 : 0,
    bestScore4: typeof data.bestScore4 === 'number' ? data.bestScore4 : 0,
    bestScore5: typeof data.bestScore5 === 'number' ? data.bestScore5 : 0,
    gamesPlayed: typeof data.gamesPlayed === 'number' ? data.gamesPlayed : 0,
  };
}

export async function fetchRecentPlayers(): Promise<PlayerProfile[]> {
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPlayerDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function searchPlayersByPrefix(
  rawTerm: string
): Promise<PlayerProfile[]> {
  const term = sanitizeNickname(rawTerm).toLowerCase();
  if (!term) return fetchRecentPlayers();

  const path = 'players';
  try {
    const prefixQ = query(
      collection(db, path),
      where('nameLower', '>=', term),
      where('nameLower', '<=', `${term}\uf8ff`),
      orderBy('nameLower'),
      limit(25)
    );
    const snap = await getDocs(prefixQ);
    return snap.docs.map((d) => mapPlayerDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function findPlayerByExactName(
  rawName: string
): Promise<PlayerProfile | null> {
  const clean = sanitizeNickname(rawName);
  if (!isValidNickname(clean)) return null;

  const playerId = makePlayerId(clean);
  const docPath = `players/${playerId}`;
  try {
    const snap = await getDoc(doc(db, 'players', playerId));
    if (snap.exists()) {
      return mapPlayerDoc(snap.id, snap.data());
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  // Fallback check by nameLower in case an earlier document used a different ID
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      where('nameLower', '==', clean.toLowerCase()),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const first = snap.docs[0];
      return mapPlayerDoc(first.id, first.data());
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrResumePlayer(
  rawName: string
): Promise<{ player: PlayerProfile; resumed: boolean }> {
  const clean = sanitizeNickname(rawName);
  if (!isValidNickname(clean)) {
    throw new Error('INVALID_NICKNAME');
  }

  const existing = await findPlayerByExactName(clean);
  if (existing) {
    return { player: existing, resumed: true };
  }

  const playerId = makePlayerId(clean);
  const docPath = `players/${playerId}`;
  const payload = {
    displayName: clean,
    nameLower: clean.toLowerCase(),
    bestScore3: 0,
    bestScore4: 0,
    bestScore5: 0,
    gamesPlayed: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'players', playerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return {
    player: {
      id: playerId,
      displayName: clean,
      nameLower: clean.toLowerCase(),
      bestScore3: 0,
      bestScore4: 0,
      bestScore5: 0,
      gamesPlayed: 0,
    },
    resumed: false,
  };
}

export async function recordPlayerScore(params: {
  player: PlayerProfile;
  gridSize: GridSize;
  score: number;
  maxTile: number;
  moves: number;
  incrementGamesPlayed: boolean;
}): Promise<PlayerProfile> {
  const { player, gridSize, score, maxTile, moves, incrementGamesPlayed } =
    params;

  const clampedScore = Math.min(5000000, Math.max(1, Math.floor(score)));
  const clampedMaxTile = Math.min(131072, Math.max(2, Math.floor(maxTile)));
  const clampedMoves = Math.min(100000, Math.max(1, Math.floor(moves)));

  const playerRef = doc(db, 'players', player.id);
  let latestPlayer = player;
  try {
    const snap = await getDoc(playerRef);
    if (snap.exists()) {
      latestPlayer = mapPlayerDoc(snap.id, snap.data());
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `players/${player.id}`);
  }

  const best3 =
    gridSize === 3
      ? Math.max(latestPlayer.bestScore3, clampedScore)
      : latestPlayer.bestScore3;
  const best4 =
    gridSize === 4
      ? Math.max(latestPlayer.bestScore4, clampedScore)
      : latestPlayer.bestScore4;
  const best5 =
    gridSize === 5
      ? Math.max(latestPlayer.bestScore5, clampedScore)
      : latestPlayer.bestScore5;
  const nextGames = incrementGamesPlayed
    ? latestPlayer.gamesPlayed + 1
    : latestPlayer.gamesPlayed;

  const scoreId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const scoreRef = doc(db, 'highscores', scoreId);

  const batch = writeBatch(db);
  batch.update(playerRef, {
    bestScore3: best3,
    bestScore4: best4,
    bestScore5: best5,
    gamesPlayed: nextGames,
    updatedAt: serverTimestamp(),
  });
  batch.set(scoreRef, {
    playerId: latestPlayer.id,
    playerName: latestPlayer.displayName,
    gridSize,
    score: clampedScore,
    maxTile: clampedMaxTile,
    moves: clampedMoves,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `players/${latestPlayer.id}`
    );
  }

  return {
    ...latestPlayer,
    bestScore3: best3,
    bestScore4: best4,
    bestScore5: best5,
    gamesPlayed: nextGames,
  };
}

export function subscribeTopPlayers(
  gridSize: GridSize,
  onData: (players: PlayerProfile[]) => void,
  onError: (err: Error) => void
): () => void {
  const bestField = getBestFieldForGrid(gridSize);
  const path = 'players';
  const q = query(collection(db, path), orderBy(bestField, 'desc'), limit(25));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => mapPlayerDoc(d.id, d.data()))
        .filter((p) => getPlayerBestForGrid(p, gridSize) > 0);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeTopRuns(
  gridSize: GridSize,
  onData: (runs: HighScoreEntry[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'highscores';
  const q = query(collection(db, path), orderBy('score', 'desc'), limit(60));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: HighScoreEntry[] = [];
      for (const d of snapshot.docs) {
        const data = d.data();
        if (data.gridSize !== gridSize) continue;
        const ts = data.createdAt as Timestamp | undefined;
        rows.push({
          id: d.id,
          playerId: String(data.playerId ?? ''),
          playerName: String(data.playerName ?? ''),
          gridSize,
          score: typeof data.score === 'number' ? data.score : 0,
          maxTile: typeof data.maxTile === 'number' ? data.maxTile : 2,
          moves: typeof data.moves === 'number' ? data.moves : 0,
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        });
        if (rows.length >= 20) break;
      }
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
