import { useCallback } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { getVisiblePlayerName } from "../utils/moderation";
import { useBlockedUserIds } from "./useBlockedUsers";

export function useOnlineNameMask() {
  const matchKind = useSelector((state: RootState) => state.lobby.matchKind);
  const blockedUserIds = useBlockedUserIds();
  const online = matchKind === "online";

  const visibleName = useCallback(
    (player: { userId?: string | null; name?: string | null } | null | undefined) => {
      const name = typeof player?.name === "string" ? player.name : "";
      if (!online) return name;
      return getVisiblePlayerName(player?.userId, name, blockedUserIds);
    },
    [blockedUserIds, online],
  );

  const visibleNameFor = useCallback(
    (userId: string | null | undefined, displayName: string) => {
      if (!online) return displayName;
      return getVisiblePlayerName(userId, displayName, blockedUserIds);
    },
    [blockedUserIds, online],
  );

  return { online, blockedUserIds, visibleName, visibleNameFor };
}
