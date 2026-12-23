import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { presenceLabel, type PresenceStatus } from "../../utils/onlinePresence";
import { HUB_AMBER, HUB_EMERALD, HUB_ROSE } from "./chrome";

export function PresencePill({ status }: { status: PresenceStatus }) {
  const hub = useHubTheme();
  const offline = status === "offline";
  const fill: Record<PresenceStatus, string> = {
    online: HUB_EMERALD,
    in_game: HUB_ROSE,
    away: HUB_AMBER,
    offline: hub.whiteFill,
  };
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 2,
        borderColor: hub.border,
        borderStyle: offline ? "dashed" : "solid",
        backgroundColor: fill[status],
      }}
    >
      {status === "online" ? <Text className="text-black font-black text-[11px]">✓</Text> : null}
      {status === "in_game" ? <Text className="text-black font-black text-[11px]">−</Text> : null}
      {status === "away" ? <Ionicons name="time-outline" size={12} color="#000000" /> : null}
      {status === "offline" ? (
        <Text className="font-black text-[11px]" style={{ color: hub.offlineInk }}>
          ○
        </Text>
      ) : null}
      <Text
        className="font-black uppercase"
        style={{ fontSize: 10, letterSpacing: 0.4, color: offline ? hub.offlineInk : "#000000" }}
      >
        {presenceLabel(status)}
      </Text>
    </View>
  );
}
