import { Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { displayInitial } from "../../utils/friends";
import { type PresenceStatus } from "../../utils/onlinePresence";
import { HUB_AMBER, HUB_EMERALD, HUB_ROSE } from "./chrome";

const BADGE_MARK: Record<PresenceStatus, string> = {
  online: "✓",
  in_game: "−",
  away: "◷",
  offline: "○",
};

export function InitialAvatar({
  name,
  color,
  size,
  status,
  badgeSize,
}: {
  name: string;
  color: string;
  size: number;
  status?: PresenceStatus;
  badgeSize?: number;
}) {
  const hub = useHubTheme();
  const badge = badgeSize ?? Math.round(size * 0.4);
  const badgeFill: Record<PresenceStatus, string> = {
    online: HUB_EMERALD,
    in_game: HUB_ROSE,
    away: HUB_AMBER,
    offline: hub.whiteFill,
  };
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 3,
          borderColor: hub.border,
          backgroundColor: color,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text className="text-black font-black" style={{ fontSize: Math.round(size * 0.42) }}>
          {displayInitial(name)}
        </Text>
      </View>
      {status ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: "absolute",
            right: -2,
            bottom: -2,
            width: badge,
            height: badge,
            borderRadius: badge / 2,
            borderWidth: 2,
            borderColor: hub.border,
            backgroundColor: badgeFill[status],
            alignItems: "center",
            justifyContent: "center",
            borderStyle: status === "offline" ? "dashed" : "solid",
          }}
        >
          <Text
            className="font-black"
            style={{
              fontSize: Math.max(9, Math.round(badge * 0.5)),
              color: status === "offline" ? hub.offlineInk : "#000000",
            }}
          >
            {BADGE_MARK[status]}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
