import { Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useHubTheme } from "../../hooks/useHubTheme";
import type { MatchmakingStatus } from "../../utils/matchmaking";
import { HardShadow, HUB_CYAN, HUB_EMERALD } from "./chrome";

const COUNTDOWN_FILL = "#fde047";

function RadarIcon({ ink }: { ink: string }) {
  return (
    <Svg width={30} height={30} viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="3" fill={ink} />
      <Path d="M9.5 22.5a9.2 9.2 0 0 1 0-13" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <Path d="M22.5 9.5a9.2 9.2 0 0 1 0 13" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <Path d="M5 27a15.5 15.5 0 0 1 0-22" stroke={ink} strokeWidth="3" strokeLinecap="round" opacity={0.45} />
      <Path d="M27 5a15.5 15.5 0 0 1 0 22" stroke={ink} strokeWidth="3" strokeLinecap="round" opacity={0.45} />
    </Svg>
  );
}

export function MatchmakingStatusCard({ status }: { status: MatchmakingStatus }) {
  const hub = useHubTheme();
  const countdown = status.phase === "countdown" || status.phase === "starting";
  return (
    <HardShadow offset={4} radius={18} style={{ marginTop: 16 }}>
      <View
        accessibilityLiveRegion="polite"
        style={{
          borderRadius: 18,
          borderWidth: 3,
          borderColor: hub.border,
          backgroundColor: countdown ? COUNTDOWN_FILL : HUB_CYAN,
          paddingHorizontal: 16,
          paddingVertical: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            borderWidth: 3,
            borderColor: hub.border,
            backgroundColor: countdown ? HUB_EMERALD : hub.whiteFill,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {countdown ? (
            <Text className="text-black font-black" style={{ fontSize: 28, lineHeight: 30 }}>
              {status.countdownSeconds || "•"}
            </Text>
          ) : (
            <RadarIcon ink={hub.isDark ? hub.whiteInk : "#000000"} />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text className="text-black font-black uppercase" numberOfLines={1} style={{ fontSize: 16, letterSpacing: 0.6 }}>
            {status.title}
          </Text>
          <Text className="text-black font-black uppercase" numberOfLines={2} style={{ fontSize: 11, marginTop: 6, letterSpacing: 0.5 }}>
            {status.waitingForMoreCopy ?? status.subtitle}
          </Text>
          {status.waitingForMoreCopy ? (
            <Text className="text-black font-black uppercase" numberOfLines={1} style={{ fontSize: 11, marginTop: 2, letterSpacing: 0.5 }}>
              {status.subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </HardShadow>
  );
}
