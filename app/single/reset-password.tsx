import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { PartyScreen } from "../../components/PartyScreen";
import { RetroButton } from "../../components/RetroButton";
import { RetroField } from "../../components/RetroField";
import { useScreenBack } from "../../hooks/useScreenBack";
import { exitTo } from "../../utils/screenTransitions";
import { MODE_SINGLE_TITLE, SINGLE_ROUTE } from "../../utils/modeSelect";
import { updatePassword } from "../../utils/supabaseAuth";
import {
  BACK_TO_SIGN_IN_A11Y,
  PASSWORD_LABEL,
  PASSWORD_UPDATED_MESSAGE,
  RESET_PASSWORD_PLACEHOLDER,
  RESET_PASSWORD_TITLE,
  runResetPassword,
} from "../../utils/singlePlayerAuth";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const onBack = useScreenBack(SINGLE_ROUTE);
  const params = useLocalSearchParams<{ token?: string }>();
  const token = typeof params.token === "string" && params.token ? params.token : "recovery";
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setPasswordError(null);
    setMessage(null);
    const result = await runResetPassword({
      token,
      password,
      reset: (body) => updatePassword(body.password),
    });
    setBusy(false);
    if (result.type === "updated") {
      setUpdated(true);
      setMessage(PASSWORD_UPDATED_MESSAGE);
      return;
    }
    if (result.type === "fields") {
      setPasswordError(result.errors.password ?? null);
      return;
    }
    setMessage(result.message);
  };

  return (
    <PartyScreen
      pill={MODE_SINGLE_TITLE}
      wordmark={RESET_PASSWORD_TITLE}
      hero="compact"
      showBack
      onBack={onBack}
      backLabel={BACK_TO_SIGN_IN_A11Y}
      scroll
    >
      {updated ? (
        <View>
          <Text className="text-black text-center font-black text-base" style={{ marginBottom: 16 }}>
            {PASSWORD_UPDATED_MESSAGE}
          </Text>
          <RetroButton
            title="LOG IN"
            variant="primary"
            labelColorClass="text-black"
            onPress={() => exitTo(router, "/single/login")}
          />
        </View>
      ) : (
        <View>
          {message ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-center font-semibold"
              style={{ color: "#991b1b", marginBottom: 12 }}
            >
              {message}
            </Text>
          ) : null}
          <RetroField
            label={PASSWORD_LABEL}
            value={password}
            onChangeText={setPassword}
            placeholder={RESET_PASSWORD_PLACEHOLDER}
            secureToggle
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            error={passwordError}
            onSubmitEditing={() => {
              void submit();
            }}
          />
          <RetroButton
            title="UPDATE PASSWORD"
            variant="primary"
            labelColorClass="text-black"
            titleFontSize={18}
            loading={busy}
            disabled={busy}
            onPress={() => {
              void submit();
            }}
          />
        </View>
      )}
    </PartyScreen>
  );
}
