import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useSelector } from "react-redux";
import { useClickSound } from "../hooks/useClickSound";
import { RootState } from "../store/store";

type RetroIconButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  onPress: () => void;
};

/** 44pt icon button matching the Settings gear: white face, radius 16, 3pt border, shadow 3. */
export function RetroIconButton({ icon, accessibilityLabel, onPress }: RetroIconButtonProps) {
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";
  const playClickSound = useClickSound();

  return (
    <TouchableOpacity
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        playClickSound();
        onPress();
      }}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={{ width: 44, height: 44, position: "relative" }}
    >
      <View
        style={[
          StyleSheet.absoluteFillObject,
          { borderRadius: 16, top: 3, left: 3 },
        ]}
        className={isDark ? "bg-white" : "bg-black"}
      />
      <View
        style={[
          StyleSheet.absoluteFillObject,
          {
            borderRadius: 16,
            borderWidth: 3,
            borderColor: isDark ? "#ffffff" : "#000000",
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
        className={isDark ? "bg-zinc-800" : "bg-white"}
      >
        <Ionicons name={icon} size={24} color={isDark ? "#ffffff" : "#000000"} />
      </View>
    </TouchableOpacity>
  );
}
