# Security Specification — 2048 Leaderboard & Player Lookup

## Data Invariants
1. **No PII**: Player documents store only pseudonyms (`displayName`, `nameLower`) and game metrics. Real names, emails, or personal identifiers must never be stored.
2. **Deterministic Player Identity**: `playerId` must match `^[a-zA-Z0-9_\-]+$` (max 128 chars). Once created, `displayName`, `nameLower`, and `createdAt` are immutable.
3. **Monotonic Player Progress**: Updates to `players/{playerId}` may only modify `bestScore3`, `bestScore4`, `bestScore5`, `gamesPlayed`, and `updatedAt`. Best scores cannot decrease, and `gamesPlayed` can increment by at most 1 per write.
4. **Verified Score Linkage**: Every `highscores/{scoreId}` document must reference an existing `players/{playerId}` document whose `displayName` matches `playerName`, with `gridSize` in `{3, 4, 5}`, `score > 0`, `moves >= 1`, and `createdAt == request.time`.
5. **Immutable Leaderboard History**: `highscores` documents cannot be updated or deleted once created; `players` documents cannot be deleted.
6. **Bounded Queries**: List queries on `players` and `highscores` require `request.query.limit != null && request.query.limit <= 100`.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Creating a `player` with extra shadow field `{ ..., isAdmin: true }` -> Blocked by `keys().hasOnly(...)`.
2. Creating a `player` with `displayName` of 1 char (`"a"`) or >20 chars -> Blocked by `.size() >= 2 && .size() <= 20`.
3. Creating a `player` with forged past `createdAt` timestamp -> Blocked by `createdAt == request.time`.
4. Creating a `player` with negative `bestScore4: -100` -> Blocked by `>= 0`.
5. Updating a `player` to overwrite `displayName` or `createdAt` -> Blocked by `affectedKeys().hasOnly(...)` + immutability check.
6. Updating a `player` to reset/lower an existing `bestScore4` -> Blocked by `incoming().bestScore4 >= existing().bestScore4`.
7. Updating a `player` with `gamesPlayed: existing().gamesPlayed + 10` -> Blocked by `<= existing().gamesPlayed + 1`.
8. Deleting any `players/{playerId}` or `highscores/{scoreId}` -> Blocked by `allow delete: if false`.
9. Creating a `highscore` with non-existent `playerId` -> Blocked by `exists(...)` / `get(...)`.
10. Creating a `highscore` where `playerName` does not match `players/{playerId}.displayName` -> Blocked by `get(...).data.displayName == incoming().playerName`.
11. Creating a `highscore` with `gridSize: 99` or `score: 0` or `score: 99999999` -> Blocked by range/enum validation.
12. Listing `highscores` without a `limit` or with `limit: 500` -> Blocked by `request.query.limit != null && request.query.limit <= 100`.
