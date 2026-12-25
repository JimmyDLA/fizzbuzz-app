/**
 * Screen Painting finish lock.
 * Battle Royale stops every painter when the first canvas is done.
 * 2v2 lets a teammate keep painting after the other teammate finishes.
 */

function readIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0);
}

export function screenPaintPlayerFinished(input: {
  playerId?: string | null;
  localFinished?: unknown;
  coverage?: unknown;
  finishedPlayerIds?: unknown;
}): boolean {
  if (input.localFinished === true) return true;
  if (typeof input.coverage === "number" && Number.isFinite(input.coverage) && input.coverage >= 100) {
    return true;
  }
  const playerId = typeof input.playerId === "string" ? input.playerId : "";
  if (!playerId) return false;
  return readIdList(input.finishedPlayerIds).includes(playerId);
}

/**
 * True when this painter should stop.
 * 2v2 ignores a teammate finish and only locks this player, or everyone after
 * the match itself ends (timeout or both teammates done).
 */
export function screenPaintControlsLocked(input: {
  mode?: string | null;
  playerId?: string | null;
  localFinished?: unknown;
  coverage?: unknown;
  gameFinished?: unknown;
  matchFinished?: unknown;
  finishedPlayerIds?: unknown;
  timeoutWinners?: unknown;
}): boolean {
  const playerDone = screenPaintPlayerFinished(input);
  if (input.mode === "2v2") {
    if (playerDone) return true;
    if (input.matchFinished === true) return true;
    if (input.gameFinished === true && readIdList(input.timeoutWinners).length > 0) return true;
    return false;
  }
  return playerDone || input.gameFinished === true;
}
