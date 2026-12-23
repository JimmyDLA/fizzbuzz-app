import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { InlineErrorBanner } from "../../components/InlineErrorBanner";
import { PartyScreen } from "../../components/PartyScreen";
import { RetroButton } from "../../components/RetroButton";
import { RetroField } from "../../components/RetroField";
import { useScreenBack } from "../../hooks/useScreenBack";
import { exitTo } from "../../utils/screenTransitions";
import { MODE_SINGLE_TITLE, SINGLE_ROUTE } from "../../utils/modeSelect";
import {
  BACK_TO_SIGN_IN_A11Y,
  EMAIL_LABEL,
  EMAIL_PLACEHOLDER,
  FORGOT_PASSWORD_MESSAGE,
  FORGOT_PASSWORD_TITLE,
  OAUTH_ERROR_MESSAGE,
  runForgotPassword,
} from "../../utils/singlePlayerAuth";
import { requestPasswordReset } from "../../utils/supabaseAuth";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const onBack = useScreenBack(SINGLE_ROUTE);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setEmailError(null);
    setBanner(null);
    const result = await runForgotPassword({
      email,
      request: (body) => requestPasswordReset(body.email),
    });
    setBusy(false);
    if (result.type === "sent") {
      setSent(true);
      return;
    }
    if (result.type === "fields") {
      setEmailError(result.errors.email ?? null);
      return;
    }
    setBanner(result.message);
  };

  return (
    <PartyScreen
      pill={MODE_SINGLE_TITLE}
      wordmark={FORGOT_PASSWORD_TITLE}
      hero="compact"
      showBack
      onBack={onBack}
      backLabel={BACK_TO_SIGN_IN_A11Y}
      scroll
    >
      {sent ? (
        <View>
          <Text className="text-black text-center font-black text-base" style={{ marginBottom: 16 }}>
            {FORGOT_PASSWORD_MESSAGE}
          </Text>
          <RetroButton
            title="BACK TO LOG IN"
            variant="primary"
            labelColorClass="text-black"
            onPress={() => exitTo(router, "/single/login")}
          />
        </View>
      ) : (
        <View>
          <Text
            className="text-black text-center font-semibold"
            style={{ fontSize: 14, opacity: 0.8, marginBottom: 16 }}
          >
            {"Enter your email and we'll send a reset link."}
          </Text>
          {banner ? <InlineErrorBanner message={banner || OAUTH_ERROR_MESSAGE} /> : null}
          <RetroField
            label={EMAIL_LABEL}
            value={email}
            onChangeText={setEmail}
            placeholder={EMAIL_PLACEHOLDER}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            autoCorrect={false}
            returnKeyType="go"
            error={emailError}
            onSubmitEditing={() => {
              void submit();
            }}
          />
          <RetroButton
            title="SEND RESET LINK"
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
