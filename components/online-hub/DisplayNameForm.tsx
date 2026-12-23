import { Text, TextInput, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_RULES_HINT,
  normalizeDisplayNameInput,
  validateDisplayNameLocal,
} from "../../utils/displayName";

export function DisplayNameForm({
  value,
  onChange,
  error,
  disabled = false,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string | null;
  disabled?: boolean;
}) {
  const hub = useHubTheme();
  const normalized = normalizeDisplayNameInput(value);
  const live = normalized ? validateDisplayNameLocal(value) : null;
  const liveError = error || (live && !live.ok ? live.message : null);

  return (
    <View>
      <Text className={`${hub.inkClass} font-semibold`} style={{ fontSize: 12, marginBottom: 8 }}>
        {DISPLAY_NAME_RULES_HINT}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        placeholder="DISPLAY NAME"
        placeholderTextColor={hub.placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={32}
        accessibilityLabel="Display name"
        style={{
          borderWidth: 3,
          borderColor: liveError ? "#dc2626" : hub.border,
          borderRadius: 14,
          backgroundColor: disabled ? hub.inputDisabled : hub.input,
          minHeight: 48,
          paddingHorizontal: 12,
          fontSize: 16,
          fontWeight: "700",
          color: hub.ink,
        }}
      />
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
        <Text
          accessibilityLiveRegion="polite"
          className="font-semibold"
          style={{ flex: 1, fontSize: 12, color: liveError ? hub.errorInk : hub.hintInk, paddingRight: 8 }}
        >
          {liveError ?? " "}
        </Text>
        <Text className={`${hub.inkClass} font-black`} style={{ fontSize: 12 }}>
          {`${normalized.length}/${DISPLAY_NAME_MAX_LENGTH}`}
        </Text>
      </View>
    </View>
  );
}
