import { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { HardShadow } from "./chrome";

export function HubSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" }}
        >
          <Pressable
            onPress={() => undefined}
            style={{ paddingHorizontal: 16, paddingBottom: 24, maxHeight: "100%", flexShrink: 1 }}
          >
            <HardShadow offset={6} radius={24} style={{ maxHeight: "100%", flexShrink: 1 }}>
              <View
                style={{
                  backgroundColor: "#fffbeb",
                  borderWidth: 3,
                  borderColor: "#000000",
                  borderRadius: 24,
                  maxHeight: 640,
                  flexShrink: 1,
                  padding: 16,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                  <Text className="text-black font-black uppercase" style={{ flex: 1, fontSize: 18, letterSpacing: 0.6 }}>
                    {title}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    onPress={onClose}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      borderWidth: 3,
                      borderColor: "#000000",
                      backgroundColor: "#ffffff",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text className="text-black font-black" style={{ fontSize: 18 }}>
                      ×
                    </Text>
                  </Pressable>
                </View>
                <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
                  {children}
                </ScrollView>
              </View>
            </HardShadow>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SheetAction({
  label,
  onPress,
  tone = "yellow",
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  tone?: "yellow" | "white" | "rose" | "emerald";
  disabled?: boolean;
}) {
  const backgroundColor =
    tone === "rose" ? "#fda4af" : tone === "emerald" ? "#34d399" : tone === "white" ? "#ffffff" : "#facc15";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        backgroundColor,
        borderWidth: 3,
        borderColor: "#000000",
        borderRadius: 14,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 12,
        opacity: disabled ? 0.5 : 1,
        marginTop: 8,
      }}
    >
      <Text className="text-black font-black uppercase" style={{ fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}
