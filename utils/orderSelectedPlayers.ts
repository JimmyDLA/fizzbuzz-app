/**
 * Contestant lookup that keeps the server's `selectedPlayers` order.
 * 2v2 teams are `selectedPlayers[0]+[1]` vs `[2]+[3]`. Filtering `players`
 * would follow lobby join order instead.
 */

export type SelectedPlayerSeat = {
  id: string;
};

/**
 * Map `selectedIds` onto `players` in the exact selected order.
 * Unknown ids and later duplicates are skipped. The first matching player
 * wins when `players` itself repeats an id.
 */
export function orderSelectedPlayers<T extends SelectedPlayerSeat>(
  players: readonly T[] | null | undefined,
  selectedIds: readonly string[] | null | undefined,
): T[] {
  if (!players || players.length === 0) return [];
  if (!selectedIds || selectedIds.length === 0) return [];

  const byId = new Map<string, T>();
  for (const player of players) {
    const id = typeof player?.id === "string" ? player.id : "";
    if (!id || byId.has(id)) continue;
    byId.set(id, player);
  }

  const seen = new Set<string>();
  const ordered: T[] = [];
  for (const rawId of selectedIds) {
    const id = typeof rawId === "string" ? rawId : "";
    if (!id || seen.has(id)) continue;
    const player = byId.get(id);
    if (!player) continue;
    seen.add(id);
    ordered.push(player);
  }
  return ordered;
}
