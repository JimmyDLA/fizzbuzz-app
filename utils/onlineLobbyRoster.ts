/**
 * Online lobby roster helpers. A rapid leave-and-rejoin can briefly seat the
 * same account twice; the lobby list keeps one row per `userId`.
 */

export type OnlineLobbySeat = {
  id: string;
  userId?: string;
  isConnected?: boolean;
};

function trimmed(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function preferSeat<T extends OnlineLobbySeat>(
  current: T,
  candidate: T,
  localSessionId: string,
): T {
  if (localSessionId && candidate.id === localSessionId) return candidate;
  if (localSessionId && current.id === localSessionId) return current;
  const currentConnected = current.isConnected !== false;
  const candidateConnected = candidate.isConnected !== false;
  if (candidateConnected && !currentConnected) return candidate;
  if (currentConnected && !candidateConnected) return current;
  // Same connection state: keep the later seat (newest join).
  return candidate;
}

/**
 * One lobby row per non-empty `userId`. Empty `userId` seats (Party Mode)
 * stay as-is. When two seats share a `userId`, keep the local `sessionId`
 * (`YOU`) if present, otherwise the connected seat, otherwise the newest.
 */
export function dedupeLobbyPlayersByUserId<T extends OnlineLobbySeat>(
  players: readonly T[],
  localSessionId?: string | null,
): T[] {
  const localId = trimmed(localSessionId);
  const chosen = new Map<string, T>();
  const userOrder: string[] = [];
  const withoutUserId: T[] = [];

  for (const player of players) {
    const userId = trimmed(player.userId);
    if (!userId) {
      withoutUserId.push(player);
      continue;
    }
    const existing = chosen.get(userId);
    if (!existing) {
      chosen.set(userId, player);
      userOrder.push(userId);
      continue;
    }
    chosen.set(userId, preferSeat(existing, player, localId));
  }

  return [...userOrder.map((userId) => chosen.get(userId) as T), ...withoutUserId];
}

/** True when this seat is the local player by session id or account id. */
export function isLocalOnlineSeat(
  seat: { id?: string | null; userId?: string | null },
  localSessionId?: string | null,
  localUserId?: string | null,
): boolean {
  const sessionId = trimmed(localSessionId);
  const userId = trimmed(localUserId);
  if (sessionId && trimmed(seat.id) === sessionId) return true;
  if (userId && trimmed(seat.userId) === userId) return true;
  return false;
}
