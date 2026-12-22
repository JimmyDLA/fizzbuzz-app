import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useClickSound } from "../../hooks/useClickSound";
import { HUB_EMERALD, HardShadow } from "./chrome";

export const MATCHMAKE_CARD_STYLE = {
  minHeight: 96,
  borderRadius: 20,
  borderWidth: 4,
  borderColor: "#000000",
  backgroundColor: HUB_EMERALD,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  paddingHorizontal: 16,
  paddingVertical: 12,
};

/** Badge sits in normal flow so it cannot cover MATCHMAKE on any width or font scale. */
export const MATCHMAKE_BADGE_ROW_STYLE = {
  width: "100%" as const,
  flexDirection: "row" as const,
  justifyContent: "flex-end" as const,
  alignItems: "center" as const,
  marginBottom: 8,
};

export const MATCHMAKE_BADGE_STYLE = {
  backgroundColor: "#ffffff",
  borderWidth: 2,
  borderColor: "#000000",
  borderRadius: 999,
  paddingHorizontal: 8,
  paddingVertical: 3,
};

export const MATCHMAKE_TITLE_STYLE = {
  width: "100%" as const,
  fontSize: 30,
  letterSpacing: 1,
  textAlign: "center" as const,
};

export const MATCHMAKE_SUBTITLE_STYLE = {
  width: "100%" as const,
  fontSize: 11.5,
  marginTop: 4,
  letterSpacing: 0.3,
  textAlign: "center" as const,
};

export function MatchmakeButton({
  online,
  onPress,
}: {
  online: boolean;
  onPress: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  const playClickSound = useClickSound();
  const subtitle = online ? "PLAY WITH ANYONE ONLINE · 3–12 PLAYERS" : "NO CONNECTION";

  return (
    <View style={{ marginBottom: 16, opacity: online ? 1 : 0.4 }}>
      <HardShadow offset={4} radius={20}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={online ? "Matchmake, play with anyone online, 3 to 12 players" : "Matchmake, no connection"}
          accessibilityState={{ disabled: !online }}
          activeOpacity={1}
          disabled={!online}
          onPressIn={() => {
            if (!online) return;
            setPressed(true);
            playClickSound();
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }}
          onPressOut={() => setPressed(false)}
          onPress={online ? onPress : undefined}
        >
          <View
            testID="matchmake-card"
            style={{
              ...MATCHMAKE_CARD_STYLE,
              transform: [{ translateX: pressed ? 0 : -4 }, { translateY: pressed ? 0 : -4 }],
            }}
          >
            <View testID="matchmake-badge-row" style={MATCHMAKE_BADGE_ROW_STYLE}>
              <View testID="matchmake-badge" style={MATCHMAKE_BADGE_STYLE}>
                <Text className="text-black font-black uppercase" style={{ fontSize: 9, letterSpacing: 0.4 }}>
                  AUTO-JOIN OR HOST
                </Text>
              </View>
            </View>
            <Text
              testID="matchmake-title"
              className="text-black font-black uppercase"
              style={MATCHMAKE_TITLE_STYLE}
            >
              MATCHMAKE
            </Text>
            <Text
              testID="matchmake-subtitle"
              className="text-black font-black uppercase text-center"
              style={MATCHMAKE_SUBTITLE_STYLE}
            >
              {subtitle}
            </Text>
          </View>
        </TouchableOpacity>
      </HardShadow>
    </View>
  );
}
