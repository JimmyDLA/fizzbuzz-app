import { Alert, Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import type { FriendListItem, StatsRow } from "../../utils/friends";
import { presenceLabel } from "../../utils/onlinePresence";
import { InitialAvatar } from "./InitialAvatar";
import { HubSheet, SheetAction } from "./HubSheet";
import { PresencePill } from "./PresencePill";
import { StatsGrid } from "./StatsGrid";

export function FriendDetailSheet({
  visible,
  friend,
  stats,
  busy,
  onClose,
  onRemove,
}: {
  visible: boolean;
  friend: FriendListItem | null;
  stats: StatsRow | null;
  busy: boolean;
  onClose: () => void;
  onRemove: () => void;
}) {
  const hub = useHubTheme();
  if (!friend) return null;

  const confirmRemove = () => {
    Alert.alert("Remove Friend", `Remove ${friend.displayName} from your friends list?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: onRemove },
    ]);
  };

  return (
    <HubSheet visible={visible} title="FRIEND" onClose={onClose}>
      <View style={{ alignItems: "center" }}>
        <InitialAvatar
          name={friend.displayName}
          color={friend.avatarColor}
          size={72}
          status={friend.status}
          badgeSize={22}
        />
        <Text
          className={`${hub.inkClass} font-black uppercase`}
          numberOfLines={1}
          style={{ fontSize: 20, marginTop: 10 }}
        >
          {friend.displayName}
        </Text>
        <View style={{ marginTop: 8 }}>
          <PresencePill status={friend.status} />
        </View>
        <Text className={`${hub.inkClass} font-semibold`} style={{ marginTop: 6, fontSize: 13 }}>
          {presenceLabel(friend.status)}
        </Text>
      </View>
      {stats ? <StatsGrid stats={stats} /> : null}
      <SheetAction label="REMOVE FRIEND" tone="rose" disabled={busy} onPress={confirmRemove} />
    </HubSheet>
  );
}
