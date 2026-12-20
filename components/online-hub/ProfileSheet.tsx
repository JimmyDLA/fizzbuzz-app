import { Alert, Text, View } from "react-native";
import type { StatsRow } from "../../utils/friends";
import { InitialAvatar } from "./InitialAvatar";
import { HubSheet, SheetAction } from "./HubSheet";
import { StatsGrid } from "./StatsGrid";
import { HUB_YELLOW } from "./chrome";

export function ProfileSheet({
  visible,
  displayName,
  avatarColor,
  stats,
  busy,
  onClose,
  onSignOut,
}: {
  visible: boolean;
  displayName: string;
  avatarColor: string;
  stats: StatsRow;
  busy: boolean;
  onClose: () => void;
  onSignOut: () => void;
}) {
  const confirmSignOut = () => {
    Alert.alert("Sign Out", "Sign out of Single Player?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: onSignOut },
    ]);
  };

  return (
    <HubSheet visible={visible} title="PROFILE" onClose={onClose}>
      <View style={{ alignItems: "center", marginBottom: 8 }}>
        <InitialAvatar name={displayName} color={avatarColor || HUB_YELLOW} size={72} status="online" badgeSize={22} />
        <Text
          className="text-black font-black uppercase"
          numberOfLines={1}
          style={{ fontSize: 20, marginTop: 10, letterSpacing: 0.5 }}
        >
          {displayName}
        </Text>
      </View>
      <StatsGrid stats={stats} />
      <SheetAction label="SIGN OUT" tone="rose" disabled={busy} onPress={confirmSignOut} />
    </HubSheet>
  );
}
