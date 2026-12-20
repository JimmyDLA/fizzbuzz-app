import { useSyncExternalStore } from "react";
import { getBlockedUserIds, subscribeBlockedUsers } from "../utils/blockedUsers";

export function useBlockedUserIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribeBlockedUsers, getBlockedUserIds, getBlockedUserIds);
}
