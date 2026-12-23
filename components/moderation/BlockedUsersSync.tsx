import { useEffect, useSyncExternalStore } from "react";
import { authSession } from "../../store/authSession";
import { clearBlockedUserIds, loadBlockedUsers } from "../../utils/blockedUsers";

/** Keep the in-memory block list in sync with the signed-in account. */
export function BlockedUsersSync() {
  const session = useSyncExternalStore(authSession.subscribe, authSession.getSnapshot, authSession.getSnapshot);

  useEffect(() => {
    if (!session) {
      clearBlockedUserIds();
      return;
    }
    void loadBlockedUsers().catch(() => undefined);
  }, [session]);

  return null;
}
