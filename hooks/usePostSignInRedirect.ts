import { usePathname, useRouter, useIsFocused } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { authSession } from "../store/authSession";
import { postSignInRedirectGate } from "../utils/postSignInNavigation";
import { forwardReplace } from "../utils/screenTransitions";

/**
 * Sends a signed-in player from Sign-In / Log In / Sign Up to Play Online once.
 * Completion handlers hydrate the session and leave navigation to this hook.
 */
export function usePostSignInRedirect(): void {
  const router = useRouter();
  const pathname = usePathname();
  const focused = useIsFocused();
  const session = useSyncExternalStore(
    authSession.subscribe,
    authSession.getSnapshot,
    authSession.getSnapshot,
  );

  useEffect(() => {
    const next = postSignInRedirectGate.nextRoute({
      hasSession: session != null,
      pathname,
      focused,
    });
    if (next) forwardReplace(router, next);
  }, [focused, pathname, router, session]);
}
