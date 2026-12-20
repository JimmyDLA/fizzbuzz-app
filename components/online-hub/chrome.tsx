import { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

export const HUB_CREAM = "#fffbeb";
export const HUB_CYAN = "#67e8f9";
export const HUB_YELLOW = "#facc15";
export const HUB_EMERALD = "#34d399";
export const HUB_ROSE = "#fda4af";
export const HUB_AMBER = "#fcd34d";
export const HUB_PALE_YELLOW = "#fef3c7";
export const HUB_GRAY_BAND = "#f5f5f4";
export const HUB_OFFLINE_TEXT = "#57534e";

export function HardShadow({
  offset,
  radius,
  children,
  style,
}: {
  offset: number;
  radius: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ position: "relative" }, style]}>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: offset,
          left: offset,
          right: -offset,
          bottom: -offset,
          borderRadius: radius,
          backgroundColor: "#000000",
        }}
      />
      {children}
    </View>
  );
}
