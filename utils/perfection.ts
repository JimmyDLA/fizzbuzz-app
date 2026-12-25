/**
 * Perfection finish lock.
 * Battle Royale stops every board when the first player places all 16 shapes.
 * 2v2 lets a teammate keep placing after the other teammate finishes.
 */

export const PERFECTION_SHAPE_COUNT = 16;

function readIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0);
}

export function perfectionPlayerFinished(input: {
  playerId?: string | null;
  matchedCount?: unknown;
  finishedPlayerIds?: unknown;
}): boolean {
  if (
    typeof input.matchedCount === "number" &&
    Number.isFinite(input.matchedCount) &&
    input.matchedCount >= PERFECTION_SHAPE_COUNT
  ) {
    return true;
  }
  const playerId = typeof input.playerId === "string" ? input.playerId : "";
  if (!playerId) return false;
  return readIdList(input.finishedPlayerIds).includes(playerId);
}

/**
 * True when this board should stop accepting drags.
 * 2v2 ignores a teammate finish and only locks this player, or everyone after
 * the match itself ends (timeout or both teammates done).
 */
export function perfectionControlsLocked(input: {
  mode?: string | null;
  playerId?: string | null;
  matchedCount?: unknown;
  gameFinished?: unknown;
  matchFinished?: unknown;
  finishedPlayerIds?: unknown;
  timeoutWinners?: unknown;
}): boolean {
  const playerDone = perfectionPlayerFinished(input);
  if (input.mode === "2v2") {
    if (playerDone) return true;
    if (input.matchFinished === true) return true;
    if (input.gameFinished === true && readIdList(input.timeoutWinners).length > 0) return true;
    return false;
  }
  return playerDone || input.gameFinished === true;
}

/** Finished copy for a player who placed all 16 shapes while the round continues. */
export function perfectionFinishedLabel(input: {
  mode?: string | null;
  playerDone?: boolean;
  matchOver?: boolean;
}): string | null {
  if (!input.playerDone) return null;
  if (input.mode === "2v2" && input.matchOver !== true) {
    return "FINISHED";
  }
  return "PERFECT!";
}
