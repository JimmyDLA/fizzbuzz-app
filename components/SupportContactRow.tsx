import { Linking, Pressable, Text, View } from "react-native";
import { supportEmail, supportMailtoUrl } from "../utils/moderation";

export function SupportContactRow({
  isDark = false,
  email = supportEmail(),
  onPress,
}: {
  isDark?: boolean;
  email?: string;
  onPress?: () => void;
}) {
  const openMail = () => {
    if (onPress) {
      onPress();
      return;
    }
    void Linking.openURL(supportMailtoUrl(email));
  };

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Support ${email}`}
      onPress={openMail}
      style={{
        borderRadius: 14,
        borderWidth: 2,
        borderColor: isDark ? "#ffffff" : "#000000",
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginTop: 6,
        backgroundColor: isDark ? "#27272a" : "#ffffff",
      }}
    >
      <View>
        <Text className={`font-black text-xs uppercase ${isDark ? "text-white" : "text-black"}`}>
          Support / Contact
        </Text>
        <Text
          className={`font-semibold text-[11px] ${isDark ? "text-white" : "text-black"}`}
          numberOfLines={1}
          style={{ marginTop: 2 }}
        >
          {email}
        </Text>
      </View>
    </Pressable>
  );
}
