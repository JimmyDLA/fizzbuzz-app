import * as AppleAuthentication from "expo-apple-authentication";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { useClickSound } from "../hooks/useClickSound";
import { RootState } from "../store/store";
import { PROVIDER_BUTTON_STYLE } from "../utils/singlePlayerAuth";
import { GoogleLogo } from "./GoogleLogo";

type ProviderButtonProps = {
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

const SLOT = PROVIDER_BUTTON_STYLE.faceHeight + PROVIDER_BUTTON_STYLE.shadowOffset;

function useShadowColor(): string {
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  return theme === "dark" ? "#ffffff" : "#000000";
}

/** White Google button. Border and hard shadow sit outside the logo and title. */
export function GoogleSignInButton({ onPress, disabled = false, loading = false }: ProviderButtonProps) {
  const shadow = useShadowColor();
  const playClickSound = useClickSound();
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sign in with Google"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => {
        playClickSound();
        onPress();
      }}
      style={{ width: "100%", height: SLOT, marginBottom: 12, opacity: disabled ? 0.5 : 1 }}
    >
      {({ pressed }) => (
        <>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: PROVIDER_BUTTON_STYLE.shadowOffset,
              left: PROVIDER_BUTTON_STYLE.shadowOffset,
              right: -PROVIDER_BUTTON_STYLE.shadowOffset,
              bottom: -PROVIDER_BUTTON_STYLE.shadowOffset,
              borderRadius: PROVIDER_BUTTON_STYLE.radius,
              backgroundColor: shadow,
            }}
          />
          <View
            style={{
              height: PROVIDER_BUTTON_STYLE.faceHeight,
              borderRadius: PROVIDER_BUTTON_STYLE.radius,
              borderWidth: PROVIDER_BUTTON_STYLE.borderWidth,
              borderColor: shadow,
              backgroundColor: PROVIDER_BUTTON_STYLE.googleFill,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              transform: [
                { translateX: pressed && !inactive ? 0 : -PROVIDER_BUTTON_STYLE.shadowOffset },
                { translateY: pressed && !inactive ? 0 : -PROVIDER_BUTTON_STYLE.shadowOffset },
              ],
            }}
          >
            {loading ? (
              <ActivityIndicator color={PROVIDER_BUTTON_STYLE.googleText} />
            ) : (
              <>
                <GoogleLogo size={20} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    color: PROVIDER_BUTTON_STYLE.googleText,
                    fontSize: PROVIDER_BUTTON_STYLE.fontSize,
                    fontWeight: PROVIDER_BUTTON_STYLE.fontWeight,
                    fontFamily: Platform.select({
                      ios: undefined,
                      android: "sans-serif-medium",
                      default: undefined,
                    }),
                  }}
                >
                  Sign in with Google
                </Text>
              </>
            )}
          </View>
        </>
      )}
    </Pressable>
  );
}

/**
 * Native Sign in with Apple. The hard shadow is a wrapper view.
 * The native button keeps Apple's fill, logo, title, and corner radius.
 */
export function AppleSignInButton({ onPress, disabled = false, loading = false }: ProviderButtonProps) {
  const shadow = useShadowColor();
  if (Platform.OS !== "ios") return null;

  return (
    <View
      pointerEvents={disabled ? "none" : "auto"}
      style={{ width: "100%", height: SLOT, marginBottom: 4, opacity: disabled ? 0.5 : 1 }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: PROVIDER_BUTTON_STYLE.shadowOffset,
          left: PROVIDER_BUTTON_STYLE.shadowOffset,
          right: -PROVIDER_BUTTON_STYLE.shadowOffset,
          bottom: -PROVIDER_BUTTON_STYLE.shadowOffset,
          borderRadius: PROVIDER_BUTTON_STYLE.radius,
          backgroundColor: shadow,
        }}
      />
      <View
        style={{
          height: PROVIDER_BUTTON_STYLE.faceHeight,
          transform: [
            { translateX: -PROVIDER_BUTTON_STYLE.shadowOffset },
            { translateY: -PROVIDER_BUTTON_STYLE.shadowOffset },
          ],
        }}
      >
        {loading ? (
          <View
            style={{
              flex: 1,
              borderRadius: PROVIDER_BUTTON_STYLE.radius,
              backgroundColor: PROVIDER_BUTTON_STYLE.appleFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ActivityIndicator color={PROVIDER_BUTTON_STYLE.appleText} />
          </View>
        ) : (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={PROVIDER_BUTTON_STYLE.radius}
            onPress={onPress}
            style={{ width: "100%", height: PROVIDER_BUTTON_STYLE.faceHeight }}
          />
        )}
      </View>
    </View>
  );
}
