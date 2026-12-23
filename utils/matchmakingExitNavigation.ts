/**
 * Matchmaking exit onto Play Online (`/single/home`).
 *
 * Play Online pushes `/single/matchmaking`. Leaving used to `replace` home,
 * which stacked a second Play Online and slid it in. `disconnect()` also
 * fired Colyseus `onLeave`, which replaced home again — a double slide-in.
 *
 * One gate owns the exit: the first caller dismisses to the existing Play
 * Online screen (`dismissTo` replaces only when home is not on the stack).
 * Later callers, including `onLeave`, a second back press, and room-loss
 * handlers, do nothing until Matchmaking is opened again.
 */

import { SINGLE_HOME_ROUTE, SINGLE_MATCHMAKING_ROUTE } from "./matchmaking";
import { isSingleHomePath, normalizeAppPathname } from "./postSignInNavigation";
import { setPendingReplaceAnimation } from "./screenTransitions";

export const MATCHMAKING_HOME_ROUTE = SINGLE_HOME_ROUTE;
export const MATCHMAKING_ROUTE = SINGLE_MATCHMAKING_ROUTE;

export type MatchmakingHomeExitRouter = {
  dismissTo: (href: never) => void;
};

export type MatchmakingExitGate = {
  claim(): boolean;
  reset(): void;
  claimed(): boolean;
};

export function isMatchmakingPath(pathname: string | null | undefined): boolean {
  const path = normalizeAppPathname(pathname);
  return path === MATCHMAKING_ROUTE || path.startsWith(`${MATCHMAKING_ROUTE}/`);
}

export function createMatchmakingExitGate(): MatchmakingExitGate {
  let consumed = false;

  return {
    claim() {
      if (consumed) return false;
      consumed = true;
      return true;
    },
    reset() {
      consumed = false;
    },
    claimed() {
      return consumed;
    },
  };
}

/** Shared by Matchmaking, Colyseus `onLeave`, and other lobby exits. */
export const matchmakingExitGate = createMatchmakingExitGate();

/**
 * First caller wins. Returns true when this caller should leave the lobby
 * for Play Online. A second press, `onLeave`, or a room-loss effect gets false.
 */
export function claimMatchmakingHomeExit(
  gate: MatchmakingExitGate = matchmakingExitGate,
): boolean {
  return gate.claim();
}

/**
 * Pop back to the Play Online screen that opened Matchmaking. `dismissTo`
 * reveals that existing route instead of replacing Matchmaking with a second
 * `/single/home`.
 */
export function dismissMatchmakingToHome(router: MatchmakingHomeExitRouter): void {
  setPendingReplaceAnimation("pop");
  router.dismissTo(MATCHMAKING_HOME_ROUTE as never);
}

/**
 * Claim the exit and dismiss to Play Online. Returns false when another
 * caller already owns this leave, so the stack cannot slide home in twice.
 */
export function leaveMatchmakingToHome(
  router: MatchmakingHomeExitRouter,
  gate: MatchmakingExitGate = matchmakingExitGate,
): boolean {
  if (!gate.claim()) return false;
  dismissMatchmakingToHome(router);
  return true;
}

/**
 * Claim a non-home exit (practice, rename, kicked) so a following `onLeave`
 * cannot replace Play Online on top of that destination.
 */
export function claimMatchmakingExit(
  gate: MatchmakingExitGate = matchmakingExitGate,
): boolean {
  return gate.claim();
}

/** Opening Matchmaking starts a fresh leave so a later back press can exit. */
export function resetMatchmakingExit(gate: MatchmakingExitGate = matchmakingExitGate): void {
  gate.reset();
}

export function shouldSkipMatchmakingHomeExit(pathname: string | null | undefined): boolean {
  return isSingleHomePath(pathname);
}
