import { Text, TouchableOpacity } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { friendRowAccessibilityLabel } from "../../utils/onlinePresence";
import type { FriendListItem } from "../../utils/friends";
import { InitialAvatar } from "./InitialAvatar";
import { PresencePill } from "./PresencePill";

export function FriendRow({
  friend,
  onPress,
}: {
  friend: FriendListItem;
  onPress: () => void;
}) {
  const hub = useHubTheme();
  const offline = friend.status === "offline";
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={friendRowAccessibilityLabel(friend.displayName, friend.status)}
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 6,
      }}
    >
      <InitialAvatar
        name={friend.displayName}
        color={friend.avatarColor}
        size={38}
        status={friend.status}
        badgeSize={18}
      />
      <Text
        className="font-black uppercase"
        numberOfLines={1}
        style={{ flex: 1, fontSize: 14, color: offline ? hub.offlineInk : hub.ink }}
      >
        {friend.displayName}
      </Text>
      <PresencePill status={friend.status} />
    </TouchableOpacity>
  );
}

export function FriendSectionHeader({
  title,
  count,
  expanded,
  bandColor,
  onToggle,
}: {
  title: string;
  count: number;
  expanded: boolean;
  bandColor: string;
  onToggle: () => void;
}) {
  const hub = useHubTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${title} ${count}`}
      accessibilityState={{ expanded }}
      onPress={onToggle}
      style={{
        backgroundColor: bandColor,
        borderTopWidth: 2,
        borderBottomWidth: 2,
        borderColor: hub.border,
        paddingHorizontal: 12,
        minHeight: 36,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text className={`${hub.inkClass} font-black`} style={{ fontSize: 14 }}>
        {expanded ? "▾" : "▸"}
      </Text>
      <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 13, letterSpacing: 0.6 }}>
        {title} ({count})
      </Text>
    </TouchableOpacity>
  );
}
