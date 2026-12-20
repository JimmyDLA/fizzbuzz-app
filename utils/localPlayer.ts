/**
 * Local seat lookup for party and online matches.
 * Online display names are not unique, so the Colyseus session id wins.
 */

export type LocalPlayerSeat = {
  id: string;
  name: string;
};

export function findLocalPlayer<T extends LocalPlayerSeat>(
  players: readonly T[],
  sessionId: string | null | undefined,
  playerName: string | null | undefined,
): T | undefined {
  const id = typeof sessionId === "string" ? sessionId.trim() : "";
  if (id) {
    const bySession = players.find((player) => player.id === id);
    if (bySession) return bySession;
  }
  const name = typeof playerName === "string" ? playerName : "";
  if (!name) return undefined;
  return players.find((player) => player.name === name);
}
