import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Text, View } from "react-native";
import { WAITING_FOR_HOST_LABEL } from "../utils/returnToLobby";

const PULSE_MS = 800;

/** Dashed non-host pill. Pulses unless Reduce Motion is on. */
export function WaitingForHostPill({ isDark }: { isDark: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    const apply = (enabled: boolean) => {
      if (active) setReduceMotion(enabled);
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(apply);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", apply);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.6,
          duration: PULSE_MS,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: PULSE_MS,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  const ink = isDark ? "#ffffff" : "#000000";

  return (
    <View style={{ minHeight: 52, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        accessibilityRole="text"
        accessibilityLabel="Waiting for host. Host sends everyone back to the lobby"
        style={{
          opacity,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingVertical: 8,
          paddingHorizontal: 20,
          borderRadius: 999,
          borderWidth: 3,
          borderStyle: "dashed",
          borderColor: ink,
          backgroundColor: isDark ? "#27272a" : "#f5f5f4",
        }}
      >
        <View
          style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ink }}
        />
        <Text
          style={{
            color: ink,
            fontSize: 15,
            fontWeight: "900",
            letterSpacing: 1.2,
            textTransform: "uppercase",
          }}
        >
          {WAITING_FOR_HOST_LABEL}
        </Text>
      </Animated.View>
    </View>
  );
}
