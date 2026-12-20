import { Text, View } from "react-native";
import { RetroIconButton } from "../RetroIconButton";
import { SettingsDropdown } from "../SettingsDropdown";

export function HubTopBar({ onBack }: { onBack: () => void }) {
  return (
    <View style={{ minHeight: 72, marginBottom: 12 }}>
      <View style={{ position: "absolute", left: 0, top: 0, zIndex: 10 }}>
        <RetroIconButton icon="chevron-back" accessibilityLabel="Back to mode select" onPress={onBack} />
      </View>
      <View style={{ position: "absolute", right: 0, top: 0, zIndex: 10 }}>
        <SettingsDropdown isHomeScreen />
      </View>
      <View style={{ alignItems: "center", paddingHorizontal: 52, paddingTop: 4 }}>
        <Text
          className="text-black text-center font-black uppercase"
          style={{
            fontSize: 24,
            letterSpacing: 0.8,
            textShadowColor: "#facc15",
            textShadowOffset: { width: 2, height: 2 },
            textShadowRadius: 0,
          }}
        >
          PLAY ONLINE
        </Text>
        <View
          className="bg-black mt-2 px-4 py-1 rounded-xl border-2 border-black"
          accessibilityRole="text"
        >
          <Text className="text-yellow-400 font-black tracking-widest text-xs uppercase text-center">
            SINGLE PLAYER
          </Text>
        </View>
      </View>
    </View>
  );
}
