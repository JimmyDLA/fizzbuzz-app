/**
 * Where this player should be after a room phase or roster change.
 *
 * The wheel and the chart are the same screen. A respin stays in `wheel`
 * and only replaces the roster, so it must not swap routes. The game screen
 * is for players who are in the round once it has left the wheel.
 */
export type MatchScreen = "/lobby" | "/chart" | "/game" | "/single/matchmaking";

export type MatchKind = "party" | "online";

export type SeatRole = "playing" | "sitting-out";

/** React slot for the wheel modal's bottom control. */
export type WheelActionSlot = "spinning" | "ready" | "dismiss";

export function seatRole(
  playerId: string | undefined,
  selectedPlayers: readonly string[],
): SeatRole {
  if (!playerId) return "sitting-out";
  return selectedPlayers.includes(playerId) ? "playing" : "sitting-out";
}

export function lobbyScreenFor(kind?: MatchKind | null): "/lobby" | "/single/matchmaking" {
  return kind === "online" ? "/single/matchmaking" : "/lobby";
}

export function screenForSeat(phase: string, role: SeatRole, kind?: MatchKind | null): MatchScreen | null {
  if (phase === "lobby") return lobbyScreenFor(kind);
  // Respin runs here. Everyone, including players who will sit out, stays
  // on the chart until the round actually starts.
  if (phase === "chart" || phase === "wheel") return "/chart";
  if (
    phase === "countdown" ||
    phase === "playing" ||
    phase === "resolution"
  ) {
    return role === "playing" ? "/game" : "/chart";
  }
  return null;
}

export function pathnameMatchesScreen(
  pathname: string | null | undefined,
  screen: MatchScreen,
): boolean {
  if (!pathname) return false;
  const path = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  return path === screen;
}

/**
 * The route to request, or null when the player is already on the right screen.
 * A respin that does not change the seat returns null for someone already on
 * the chart, so the wheel animation is the only thing that runs.
 */
export function navigationTarget(
  pathname: string | null | undefined,
  phase: string,
  role: SeatRole,
  kind?: MatchKind | null,
): MatchScreen | null {
  const next = screenForSeat(phase, role, kind);
  if (!next || !pathname) return null;
  if (pathnameMatchesScreen(pathname, next)) return null;
  return next;
}

/**
 * The spinning label uses a shadow utility. The ready row does not.
 * Those have to be different slots: css-interop crashes if a view gains
 * that utility after its first paint while it is under React Navigation.
 */
export function wheelActionSlot(
  spinning: boolean,
  selected: boolean,
): WheelActionSlot {
  if (spinning) return "spinning";
  if (selected) return "ready";
  return "dismiss";
}
