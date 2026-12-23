import * as Haptics from "expo-haptics";
import { Text, TouchableOpacity, View } from "react-native";
import { useClickSound } from "../../hooks/useClickSound";
import { useHubTheme } from "../../hooks/useHubTheme";
import {
  LOW_COUNT_PARTY_LABEL,
  LOW_COUNT_PRACTICE_LABEL,
  LOW_COUNT_PROMPT_BODY,
  LOW_COUNT_PROMPT_TITLE,
} from "../../utils/onlinePlayerCount";
import { HUB_PALE_YELLOW, HUB_YELLOW, HardShadow } from "./chrome";

function PromptAction({
  label,
  fill,
  inkClass,
  testID,
  onPress,
}: {
  label: string;
  fill: string;
  inkClass: string;
  testID: string;
  onPress: () => void;
}) {
  const hub = useHubTheme();
  const playClickSound = useClickSound();
  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.85}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        playClickSound();
        onPress();
      }}
      style={{ flex: 1 }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 3,
          left: 3,
          right: -3,
          bottom: -3,
          borderRadius: 12,
          backgroundColor: hub.shadow,
        }}
      />
      <View
        style={{
          minHeight: 44,
          borderRadius: 12,
          borderWidth: 3,
          borderColor: hub.border,
          backgroundColor: fill,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 8,
        }}
      >
        <Text className={`${inkClass} font-black uppercase`} style={{ fontSize: 12, letterSpacing: 0.4 }}>
          {label}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export function LowCountPrompt({
  visible,
  onPartyMode,
  onPractice,
}: {
  visible: boolean;
  onPartyMode: () => void;
  onPractice: () => void;
}) {
  const hub = useHubTheme();
  if (!visible) return null;

  return (
    <HardShadow offset={4} radius={16} style={{ marginBottom: 16 }}>
      <View
        testID="low-count-prompt"
        style={{
          backgroundColor: HUB_PALE_YELLOW,
          borderWidth: 3,
          borderColor: hub.border,
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 12,
          gap: 10,
        }}
      >
        <Text className="text-black font-black uppercase" style={{ fontSize: 13, letterSpacing: 0.5 }}>
          {LOW_COUNT_PROMPT_TITLE}
        </Text>
        <Text className="text-black font-semibold" style={{ fontSize: 13, lineHeight: 18 }}>
          {LOW_COUNT_PROMPT_BODY}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <PromptAction
            label={LOW_COUNT_PARTY_LABEL}
            fill={HUB_YELLOW}
            inkClass="text-black"
            testID="low-count-party"
            onPress={onPartyMode}
          />
          <PromptAction
            label={LOW_COUNT_PRACTICE_LABEL}
            fill={hub.whiteFill}
            inkClass={hub.isDark ? hub.inkClass : "text-black"}
            testID="low-count-practice"
            onPress={onPractice}
          />
        </View>
      </View>
    </HardShadow>
  );
}
