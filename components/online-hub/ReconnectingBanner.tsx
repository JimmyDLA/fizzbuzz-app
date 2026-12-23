import { Text, View } from "react-native";
import { useSelector } from "react-redux";
import { useHubTheme } from "../../hooks/useHubTheme";
import { RootState } from "../../store/store";
import { RECONNECTING_COPY, shouldShowOnlineReconnectBanner } from "../../utils/onlineEdgeCases";
import { HUB_CYAN } from "./chrome";

/** Online-only banner while Colyseus is retrying a dropped seat. Hidden after Game Over. */
export function ReconnectingBanner() {
  const hub = useHubTheme();
  const matchKind = useSelector((state: RootState) => state.lobby.matchKind);
  const reconnecting = useSelector((state: RootState) => state.lobby.reconnecting);
  const gamePhase = useSelector((state: RootState) => state.lobby.gamePhase);
  const visible = shouldShowOnlineReconnectBanner({
    matchKind,
    reconnecting,
    gameOver: gamePhase === "gameover",
  });

  if (!visible) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 64,
        left: 0,
        right: 0,
        zIndex: 100003,
        elevation: 100003,
        alignItems: "center",
        paddingHorizontal: 24,
      }}
    >
      <View style={{ maxWidth: 420, width: "100%" }}>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            right: -4,
            bottom: -4,
            backgroundColor: hub.shadow,
            borderRadius: 16,
          }}
        />
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: HUB_CYAN,
            borderWidth: 4,
            borderColor: hub.border,
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <Text className="text-black font-black text-xs uppercase tracking-wide text-center">
            {RECONNECTING_COPY}
          </Text>
        </View>
      </View>
    </View>
  );
}
