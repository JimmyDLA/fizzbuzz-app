import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useClickSound } from "../../hooks/useClickSound";
import { HUB_EMERALD, HardShadow } from "./chrome";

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
            style={{
              minHeight: 96,
              borderRadius: 20,
              borderWidth: 4,
              borderColor: "#000000",
              backgroundColor: HUB_EMERALD,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 16,
              paddingVertical: 12,
              transform: [{ translateX: pressed ? 0 : -4 }, { translateY: pressed ? 0 : -4 }],
            }}
          >
            <View
              style={{
                position: "absolute",
                top: 8,
                right: 8,
                backgroundColor: "#ffffff",
                borderWidth: 2,
                borderColor: "#000000",
                borderRadius: 999,
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Text className="text-black font-black uppercase" style={{ fontSize: 9, letterSpacing: 0.4 }}>
                AUTO-JOIN OR HOST
              </Text>
            </View>
            <Text className="text-black font-black uppercase" style={{ fontSize: 30, letterSpacing: 1 }}>
              MATCHMAKE
            </Text>
            <Text
              className="text-black font-black uppercase text-center"
              style={{ fontSize: 11.5, marginTop: 4, letterSpacing: 0.3 }}
            >
              {subtitle}
            </Text>
          </View>
        </TouchableOpacity>
      </HardShadow>
    </View>
  );
}
