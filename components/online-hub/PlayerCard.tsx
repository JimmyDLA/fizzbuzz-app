import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Text, TouchableOpacity, View } from "react-native";
import { useClickSound } from "../../hooks/useClickSound";
import { useHubTheme } from "../../hooks/useHubTheme";
import { HUB_CYAN, HUB_EMERALD, HUB_YELLOW, HardShadow } from "./chrome";
import { InitialAvatar } from "./InitialAvatar";

export function PlayerCard({
  displayName,
  onAddFriend,
  onOpenProfile,
}: {
  displayName: string;
  onAddFriend: () => void;
  onOpenProfile: () => void;
}) {
  const hub = useHubTheme();
  const playClickSound = useClickSound();

  return (
    <HardShadow offset={6} radius={20} style={{ marginBottom: 16 }}>
      <View
        style={{
          backgroundColor: HUB_CYAN,
          borderWidth: 3,
          borderColor: hub.border,
          borderRadius: 20,
          paddingHorizontal: 12,
          paddingVertical: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <InitialAvatar name={displayName} color={HUB_YELLOW} size={54} status="online" badgeSize={21} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            className="text-black font-black uppercase"
            numberOfLines={1}
            ellipsizeMode="tail"
            style={{ fontSize: 16, letterSpacing: 0.4 }}
          >
            {displayName}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: HUB_EMERALD,
                borderWidth: 1,
                borderColor: hub.border,
              }}
            />
            <Text className="text-black font-black uppercase" style={{ fontSize: 11, letterSpacing: 0.6 }}>
              ONLINE
            </Text>
          </View>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add friend"
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            playClickSound();
            onAddFriend();
          }}
          style={{
            backgroundColor: HUB_YELLOW,
            borderWidth: 2,
            borderColor: hub.border,
            borderRadius: 999,
            paddingHorizontal: 10,
            minHeight: 36,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text className="text-black font-black uppercase" style={{ fontSize: 12 }}>
            + ADD
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Profile"
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            playClickSound();
            onOpenProfile();
          }}
          style={{ width: 36, height: 36 }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 3,
              left: 3,
              right: -3,
              bottom: -3,
              borderRadius: 12,
              backgroundColor: hub.shadow,
            }}
          />
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              borderWidth: 3,
              borderColor: hub.border,
              backgroundColor: hub.whiteFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="person" size={18} color={hub.whiteInk} />
          </View>
        </TouchableOpacity>
      </View>
    </HardShadow>
  );
}
