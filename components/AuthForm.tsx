import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { usePostSignInRedirect } from "../hooks/usePostSignInRedirect";
import { authSession } from "../store/authSession";
import {
  CONFIRM_EMAIL_MESSAGE,
  EMAIL_LABEL,
  OAUTH_ERROR_MESSAGE,
  PASSWORD_LABEL,
  loginFormModel,
  runEmailLogin,
  runEmailSignup,
  signupFormModel,
  type SignInPhase,
} from "../utils/singlePlayerAuth";
import { signInWithEmail, signUpWithEmail } from "../utils/supabaseAuth";
import { InlineErrorBanner } from "./InlineErrorBanner";
import { RetroButton } from "./RetroButton";
import { RetroField } from "./RetroField";

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  usePostSignInRedirect();
  const model = mode === "signup" ? signupFormModel() : loginFormModel();
  const passwordRef = useRef<{ focus: () => void } | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [emailExists, setEmailExists] = useState(false);
  const [phase, setPhase] = useState<SignInPhase>({ status: "idle" });

  const submit = async () => {
    if (phase.status === "loading") return;
    setPhase({ status: "loading", provider: "email" });
    setEmailError(null);
    setPasswordError(null);
    setFormMessage(null);
    setConfirmMessage(null);
    setEmailExists(false);

    const result =
      mode === "signup"
        ? await runEmailSignup({
            email,
            password,
            signup: async (body) => {
              const signedUp = await signUpWithEmail(body);
              if (signedUp.kind === "confirm") return { confirm: true };
              return signedUp.session;
            },
          })
        : await runEmailLogin({
            email,
            password,
            login: (body) => signInWithEmail(body),
          });

    if (result.type === "success") {
      await authSession.hydrate();
      setPhase({ status: "idle" });
      return;
    }
    setPhase({ status: "idle" });
    if (result.type === "confirm") {
      setConfirmMessage(result.message);
      return;
    }
    if (result.type === "fields") {
      setEmailError(result.errors.email ?? null);
      setPasswordError(result.errors.password ?? null);
      if (result.emailExists) {
        setEmailError(result.emailExists.email);
        setEmailExists(true);
      }
      return;
    }
    if (result.type === "message") {
      setFormMessage(result.message);
      return;
    }
    setFormMessage(result.message);
  };

  return (
    <View>
      {formMessage === OAUTH_ERROR_MESSAGE ? <InlineErrorBanner message={formMessage} /> : null}
      {confirmMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-black text-center font-semibold"
          style={{ marginBottom: 12, fontSize: 14 }}
        >
          {confirmMessage || CONFIRM_EMAIL_MESSAGE}
        </Text>
      ) : null}
      {formMessage && formMessage !== OAUTH_ERROR_MESSAGE ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-center font-semibold"
          style={{ color: "#991b1b", marginBottom: 12, fontSize: 14 }}
        >
          {formMessage}
        </Text>
      ) : null}
      <RetroField
        label={EMAIL_LABEL}
        value={email}
        onChangeText={setEmail}
        placeholder={model.emailPlaceholder}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        autoCorrect={false}
        returnKeyType="next"
        error={emailError}
        errorLinkLabel={emailExists ? "Log in" : undefined}
        errorLinkTail={emailExists ? "instead." : undefined}
        onErrorLinkPress={() => router.push("/single/login" as never)}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <RetroField
        inputRef={passwordRef}
        label={PASSWORD_LABEL}
        value={password}
        onChangeText={setPassword}
        placeholder={model.passwordPlaceholder}
        secureToggle
        autoCapitalize="none"
        autoComplete={mode === "signup" ? "new-password" : "password"}
        textContentType={model.passwordContentType}
        returnKeyType="go"
        error={passwordError}
        onSubmitEditing={() => {
          void submit();
        }}
      />
      {model.showsForgotPassword ? (
        <View style={{ minHeight: 44, alignItems: "flex-end", justifyContent: "center", marginTop: -6, marginBottom: 8 }}>
          <Text
            accessibilityRole="link"
            onPress={() => router.push(model.forgotPasswordRoute as never)}
            className="text-black font-black underline"
            style={{ fontSize: 15 }}
          >
            Forgot password?
          </Text>
        </View>
      ) : null}
      <RetroButton
        title={model.cta}
        variant="primary"
        labelColorClass="text-black"
        onPress={() => {
          void submit();
        }}
        disabled={phase.status === "loading"}
        loading={phase.status === "loading"}
        style={model.showsFooter ? undefined : { marginBottom: 0 }}
      />
      {model.showsFooter && model.footerLead && model.footerLink && model.footerRoute ? (
        <View style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text className="text-black text-[15px] font-semibold">
            {model.footerLead}
            <Text
              accessibilityRole="link"
              onPress={() => router.push(model.footerRoute as never)}
              className="font-black underline"
            >
              {model.footerLink}
            </Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}
