import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HubBackdrop } from "../../components/online-hub/HubBackdrop";
import { HardShadow } from "../../components/online-hub/chrome";
import { RetroIconButton } from "../../components/RetroIconButton";
import { SettingsDropdown } from "../../components/SettingsDropdown";
import { useScreenBack } from "../../hooks/useScreenBack";

export default function MatchmakingPlaceholderScreen() {
  const onBack = useScreenBack("/single/home", "replace");

  return (
    <HubBackdrop>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }} edges={["top", "bottom"]}>
        <View style={{ minHeight: 72, marginBottom: 16 }}>
          <View style={{ position: "absolute", left: 0, top: 0, zIndex: 10 }}>
            <RetroIconButton icon="chevron-back" accessibilityLabel="Back to online hub" onPress={onBack} />
          </View>
          <View style={{ position: "absolute", right: 0, top: 0, zIndex: 10 }}>
            <SettingsDropdown isHomeScreen />
          </View>
          <View style={{ alignItems: "center", paddingHorizontal: 52, paddingTop: 8 }}>
            <Text
              className="text-black text-center font-black uppercase"
              style={{
                fontSize: 24,
                textShadowColor: "#facc15",
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 0,
              }}
            >
              MATCHMAKE
            </Text>
          </View>
        </View>
        <HardShadow offset={6} radius={24} style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: "#ffffff",
              borderWidth: 3,
              borderColor: "#000000",
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
              padding: 24,
            }}
          >
            <Text className="text-black font-black uppercase text-center" style={{ fontSize: 20 }}>
              MATCHMAKING IS ON THE WAY
            </Text>
            <Text className="text-black font-semibold text-center" style={{ fontSize: 14, marginTop: 10 }}>
              Auto-join or host will land here next. Head back to the hub to see friends.
            </Text>
          </View>
        </HardShadow>
      </SafeAreaView>
    </HubBackdrop>
  );
}
