import { router, usePathname } from "expo-router";
import { useEffect } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { navigationTarget, type SeatRole } from "../utils/matchRoute";
import { forwardReplace } from "../utils/screenTransitions";

/** Chart and game share one roster rule. Staying on that screen does not replace. */
export function useMatchRoute(phase: string, amISelected: boolean): void {
  const pathname = usePathname();
  const matchKind = useSelector((state: RootState) => state.lobby.matchKind);
  const role: SeatRole = amISelected ? "playing" : "sitting-out";

  useEffect(() => {
    const next = navigationTarget(pathname, phase, role, matchKind);
    if (!next) return;
    forwardReplace(router, next);
  }, [pathname, phase, role, matchKind]);
}
