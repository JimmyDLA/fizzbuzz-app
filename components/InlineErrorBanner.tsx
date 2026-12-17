import { Text, View } from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";

/** Same amber card as CardErrorToast, kept inside the screen card. */
export function InlineErrorBanner({ message }: { message: string }) {
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";

  return (
    <View style={{ marginBottom: 14 }}>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 4,
          left: 4,
          right: -4,
          bottom: -4,
          borderRadius: 16,
          backgroundColor: isDark ? "#ffffff" : "#000000",
        }}
      />
      <View
        accessibilityRole="alert"
        style={{
          borderRadius: 16,
          borderWidth: 4,
          borderColor: isDark ? "#ffffff" : "#000000",
        }}
        className="bg-amber-400 px-4 py-3"
      >
        <Text className="text-black font-black text-xs uppercase tracking-wide text-center">
          {message}
        </Text>
      </View>
    </View>
  );
}
