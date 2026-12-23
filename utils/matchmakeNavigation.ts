/**
 * Play Online MATCHMAKE lock. A second tap while Matchmaking is opening
 * must not push another `/single/matchmaking` screen.
 */

export type MatchmakeNavigationLock = {
  claim(): boolean;
  release(): void;
  claimed(): boolean;
};

export function createMatchmakeNavigationLock(): MatchmakeNavigationLock {
  let locked = false;
  return {
    claim() {
      if (locked) return false;
      locked = true;
      return true;
    },
    release() {
      locked = false;
    },
    claimed() {
      return locked;
    },
  };
}

/** Shared by Play Online MATCHMAKE and the hub returning to focus. */
export const matchmakeNavigationLock = createMatchmakeNavigationLock();

export function claimMatchmakeNavigation(
  lock: MatchmakeNavigationLock = matchmakeNavigationLock,
): boolean {
  return lock.claim();
}

export function releaseMatchmakeNavigation(
  lock: MatchmakeNavigationLock = matchmakeNavigationLock,
): void {
  lock.release();
}
