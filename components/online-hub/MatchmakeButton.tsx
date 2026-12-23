import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useClickSound } from "../../hooks/useClickSound";
import { useHubTheme } from "../../hooks/useHubTheme";
import { HUB_EMERALD, HardShadow } from "./chrome";

/** Compact pill height; half of it sits above the card's top border. */
export const MATCHMAKE_BADGE_HEIGHT = 20;

export const MATCHMAKE_WRAP_STYLE = {
  marginTop: 14,
  marginBottom: 16,
  overflow: "visible" as const,
};

export const MATCHMAKE_SHADOW_STYLE = {
  overflow: "visible" as const,
};

export const MATCHMAKE_PRESSABLE_STYLE = {
  overflow: "visible" as const,
};

export const MATCHMAKE_CARD_STYLE = {
  minHeight: 96,
  borderRadius: 20,
  borderWidth: 4,
  backgroundColor: HUB_EMERALD,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  paddingHorizontal: 16,
  paddingVertical: 12,
  overflow: "visible" as const,
};

/**
 * Pill straddles the top-right black border. Absolute `top` is measured from
 * the padding edge, so subtract the 4 pt card border to put the pill's
 * vertical center on the outer top edge.
 */
export const MATCHMAKE_BADGE_STYLE = {
  position: "absolute" as const,
  top: -(MATCHMAKE_BADGE_HEIGHT / 2) - MATCHMAKE_CARD_STYLE.borderWidth,
  right: 14,
  zIndex: 2,
  height: MATCHMAKE_BADGE_HEIGHT,
  borderWidth: 2,
  borderRadius: 999,
  paddingHorizontal: 8,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  overflow: "visible" as const,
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
  const hub = useHubTheme();
  const [pressed, setPressed] = useState(false);
  const playClickSound = useClickSound();
  const subtitle = online ? "PLAY WITH ANYONE ONLINE · 3–12 PLAYERS" : "NO CONNECTION";

  return (
    <View
      testID="matchmake-wrap"
      style={{ ...MATCHMAKE_WRAP_STYLE, opacity: online ? 1 : 0.4 }}
    >
      <HardShadow offset={4} radius={20} style={MATCHMAKE_SHADOW_STYLE}>
        <TouchableOpacity
          testID="matchmake-pressable"
          accessibilityRole="button"
          accessibilityLabel={online ? "Matchmake, play with anyone online, 3 to 12 players" : "Matchmake, no connection"}
          accessibilityState={{ disabled: !online }}
          activeOpacity={1}
          disabled={!online}
          style={MATCHMAKE_PRESSABLE_STYLE}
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
              borderColor: hub.border,
              transform: [{ translateX: pressed ? 0 : -4 }, { translateY: pressed ? 0 : -4 }],
            }}
          >
            <View
              testID="matchmake-badge"
              pointerEvents="none"
              style={{
                ...MATCHMAKE_BADGE_STYLE,
                backgroundColor: hub.isDark ? hub.whiteFill : "#FFFFFF",
                borderColor: hub.border,
              }}
            >
              <Text
                className={`${hub.isDark ? hub.inkClass : "text-black"} font-black uppercase`}
                style={{ fontSize: 9, letterSpacing: 0.4, lineHeight: 12 }}
              >
                AUTO-JOIN OR HOST
              </Text>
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
