import { Ionicons } from "@expo/vector-icons";
import { useState, type RefObject } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";

type RetroFieldProps = {
  label: string;
  error?: string | null;
  errorLinkLabel?: string;
  errorLinkTail?: string;
  onErrorLinkPress?: () => void;
  secureToggle?: boolean;
  inputRef?: RefObject<{ focus: () => void } | null>;
} & TextInputProps;

const ERROR_BORDER = "#dc2626";

/** Left-aligned form field. RetroInput stays the centered name / room-code field. */
export function RetroField({
  label,
  error,
  errorLinkLabel,
  errorLinkTail,
  onErrorLinkPress,
  secureToggle = false,
  inputRef,
  style,
  secureTextEntry,
  ...props
}: RetroFieldProps) {
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";
  const [visible, setVisible] = useState(false);
  const borderColor = error ? ERROR_BORDER : isDark ? "#ffffff" : "#000000";
  const shadow = isDark ? "#ffffff" : "#000000";
  const hidden = secureToggle ? !visible : Boolean(secureTextEntry);

  return (
    <View style={{ marginBottom: 14 }}>
      <Text
        className={`font-black uppercase ${isDark ? "text-white" : "text-black"}`}
        style={{ fontSize: 13, letterSpacing: 1.3, marginBottom: 6, marginLeft: 4 }}
      >
        {label}
      </Text>
      <View style={{ minHeight: 56 }}>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 3,
            left: 3,
            right: -3,
            bottom: -3,
            borderRadius: 16,
            backgroundColor: shadow,
          }}
        />
        <View
          style={{
            minHeight: 53,
            borderRadius: 16,
            borderWidth: 3,
            borderColor,
            backgroundColor: isDark ? "#27272a" : "#ffffff",
            justifyContent: "center",
          }}
        >
          <TextInput
            ref={inputRef as never}
            {...props}
            secureTextEntry={hidden}
            accessibilityLabel={props.accessibilityLabel ?? label}
            placeholderTextColor={isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.35)"}
            style={[
              styles.input,
              { color: isDark ? "#ffffff" : "#000000", paddingRight: secureToggle ? 48 : 14 },
              style,
            ]}
          />
          {secureToggle ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={visible ? "Hide password" : "Show password"}
              accessibilityState={{ selected: visible }}
              onPress={() => setVisible((current) => !current)}
              hitSlop={4}
              style={styles.eye}
            >
              <Ionicons
                name={visible ? "eye-off-outline" : "eye-outline"}
                size={24}
                color={isDark ? "#ffffff" : "#000000"}
              />
            </Pressable>
          ) : null}
        </View>
      </View>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ marginTop: 8, marginLeft: 4, minHeight: errorLinkLabel ? 44 : undefined }}
          className="text-[13px] font-semibold"
        >
          <Text style={{ color: "#991b1b" }}>{error}</Text>
          {errorLinkLabel ? (
            <Text
              accessibilityRole="link"
              onPress={onErrorLinkPress}
              style={{ color: "#991b1b", fontWeight: "800", textDecorationLine: "underline" }}
            >
              {` ${errorLinkLabel}`}
            </Text>
          ) : null}
          {errorLinkTail ? <Text style={{ color: "#991b1b" }}>{` ${errorLinkTail}`}</Text> : null}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    fontSize: 17,
    paddingLeft: 14,
    paddingVertical: 12,
    minHeight: 47,
  },
  eye: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
