import { router, usePathname } from "expo-router";
import { useEffect } from "react";
import { navigationTarget, type SeatRole } from "../utils/matchRoute";

/** Chart and game share one roster rule. Staying on that screen does not replace. */
export function useMatchRoute(phase: string, amISelected: boolean): void {
  const pathname = usePathname();
  const role: SeatRole = amISelected ? "playing" : "sitting-out";

  useEffect(() => {
    const next = navigationTarget(pathname, phase, role);
    if (!next) return;
    router.replace(next);
  }, [pathname, phase, role]);
}
