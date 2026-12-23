import { Pressable, Text, View } from "react-native";

export function SettingsLinkRow({
  label,
  detail,
  accessibilityLabel,
  isDark = false,
  destructive = false,
  onPress,
}: {
  label: string;
  detail?: string;
  accessibilityLabel?: string;
  isDark?: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={destructive ? "button" : "link"}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={{
        borderRadius: 14,
        borderWidth: 2,
        borderColor: isDark ? "#ffffff" : "#000000",
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginTop: 6,
        backgroundColor: destructive ? (isDark ? "#7f1d1d" : "#fecdd3") : isDark ? "#27272a" : "#ffffff",
      }}
    >
      <View>
        <Text
          className={`font-black text-xs uppercase ${
            destructive ? (isDark ? "text-white" : "text-black") : isDark ? "text-white" : "text-black"
          }`}
        >
          {label}
        </Text>
        {detail ? (
          <Text
            className={`font-semibold text-[11px] ${isDark ? "text-white" : "text-black"}`}
            numberOfLines={1}
            style={{ marginTop: 2 }}
          >
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
