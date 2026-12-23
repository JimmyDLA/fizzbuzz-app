import { Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import type { OnlinePresenceView } from "../../utils/onlinePlayerCount";
import { HUB_EMERALD } from "./chrome";

export function OnlinePlayerCount({ view }: { view: OnlinePresenceView }) {
  const hub = useHubTheme();
  if (!view.countLabel) return null;

  return (
    <View
      testID="online-player-count"
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={
        view.waitingLabel ? `${view.countLabel}. ${view.waitingLabel}` : view.countLabel
      }
      style={{
        alignItems: "center",
        marginBottom: 12,
        gap: 4,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {view.loading ? null : (
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: HUB_EMERALD,
              borderWidth: 2,
              borderColor: hub.border,
            }}
          />
        )}
        <Text
          className={`${hub.inkClass} font-black`}
          style={{ fontSize: 14, letterSpacing: 0.2, opacity: view.loading ? 0.55 : 1 }}
        >
          {view.countLabel}
        </Text>
      </View>
      {view.waitingLabel ? (
        <Text className={`${hub.inkClass} font-semibold`} style={{ fontSize: 12, opacity: 0.7 }}>
          {view.waitingLabel}
        </Text>
      ) : null}
    </View>
  );
}
