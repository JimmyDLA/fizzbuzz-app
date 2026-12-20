import * as AppleAuthentication from "expo-apple-authentication";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Platform, Text, View } from "react-native";
import { AppleSignInButton, GoogleSignInButton } from "../../components/AuthProviderButton";
import { GoogleAuthRequest } from "../../components/GoogleAuthRequest";
import { InlineErrorBanner } from "../../components/InlineErrorBanner";
import { PartyScreen } from "../../components/PartyScreen";
import { RetroButton } from "../../components/RetroButton";
import { useScreenBack } from "../../hooks/useScreenBack";
import { authSession } from "../../store/authSession";
import { MODE_SELECT_ROUTE } from "../../utils/modeSelect";
import {
  OAUTH_ERROR_MESSAGE,
  googleSignInConfigured,
  phaseAfterProvider,
  readGoogleClientConfig,
  readGoogleIdToken,
  runProviderSignIn,
  signInCardModel,
  signInControls,
  type GoogleAuthResponse,
  type SignInPhase,
} from "../../utils/singlePlayerAuth";
import {
  createAppleNoncePair,
  signInWithAppleIdToken,
  signInWithGoogleIdToken,
} from "../../utils/supabaseAuth";

WebBrowser.maybeCompleteAuthSession();

export default function SingleSignInScreen() {
  const router = useRouter();
  const onBack = useScreenBack(MODE_SELECT_ROUTE);
  const session = useSyncExternalStore(
    authSession.subscribe,
    authSession.getSnapshot,
    authSession.getSnapshot,
  );
  const model = signInCardModel(Platform.OS);
  const config = readGoogleClientConfig({
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  });
  const platformClientId =
    Platform.OS === "android"
      ? config.androidClientId
      : Platform.OS === "web"
        ? config.webClientId
        : config.iosClientId;
  const promptRef = useRef<(() => Promise<GoogleAuthResponse>) | null>(null);
  const [googleResponse, setGoogleResponse] = useState<GoogleAuthResponse | null>(null);
  const onGoogleResponse = useCallback((response: GoogleAuthResponse | null) => {
    setGoogleResponse(response);
  }, []);
  const [phase, setPhase] = useState<SignInPhase>({ status: "idle" });
  const attemptRef = useRef(0);
  const waitingRef = useRef(0);
  const controls = signInControls(phase);

  useEffect(() => {
    if (session) router.replace("/single/home" as never);
  }, [router, session]);

  const finish = async (outcome: Awaited<ReturnType<typeof runProviderSignIn>>) => {
    if (outcome.type === "success") {
      await authSession.hydrate();
      setPhase({ status: "idle" });
      router.replace("/single/home" as never);
      return;
    }
    setPhase(phaseAfterProvider(outcome));
  };

  const completeGoogle = async (idToken: string) => {
    const outcome = await runProviderSignIn({
      prompt: async () => ({ status: "success", idToken }),
      exchange: (prompted) => signInWithGoogleIdToken(prompted.idToken ?? ""),
    });
    await finish(outcome);
  };

  useEffect(() => {
    if (phase.status !== "loading" || phase.provider !== "google") return;
    if (waitingRef.current !== attemptRef.current) return;
    if (!googleResponse || googleResponse.type !== "success") return;
    const token = googleResponse.authentication?.idToken || googleResponse.params?.id_token;
    if (!token) return;
    waitingRef.current = 0;
    void completeGoogle(token);
    // completeGoogle is recreated each render; the attempt ref gates a single exchange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleResponse, phase]);

  const onGoogle = async () => {
    if (phase.status === "loading") return;
    if (!googleSignInConfigured(config, Platform.OS) || !promptRef.current) {
      setPhase({ status: "error", message: OAUTH_ERROR_MESSAGE });
      return;
    }
    setPhase({ status: "loading", provider: "google" });
    const attempt = ++attemptRef.current;
    let result: GoogleAuthResponse;
    try {
      result = await promptRef.current();
    } catch {
      if (attempt === attemptRef.current) {
        setPhase({ status: "error", message: OAUTH_ERROR_MESSAGE });
      }
      return;
    }
    if (attempt !== attemptRef.current) return;
    const parsed = readGoogleIdToken(result);
    if (parsed.status === "cancel") {
      setPhase({ status: "idle" });
      return;
    }
    if (parsed.status === "success" && parsed.idToken) {
      await completeGoogle(parsed.idToken);
      return;
    }
    if (result.type === "success" && result.params?.code) {
      waitingRef.current = attempt;
      setTimeout(() => {
        if (waitingRef.current === attempt) {
          waitingRef.current = 0;
          setPhase({ status: "error", message: OAUTH_ERROR_MESSAGE });
        }
      }, 20000);
      return;
    }
    setPhase({ status: "error", message: OAUTH_ERROR_MESSAGE });
  };

  const onApple = async () => {
    if (phase.status === "loading") return;
    setPhase({ status: "loading", provider: "apple" });
    let nonce: { rawNonce: string; hashedNonce: string };
    try {
      nonce = await createAppleNoncePair();
    } catch {
      setPhase({ status: "error", message: OAUTH_ERROR_MESSAGE });
      return;
    }
    const outcome = await runProviderSignIn({
      prompt: async () => {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
          nonce: nonce.hashedNonce,
        });
        if (!credential.identityToken) return { status: "error" };
        return {
          status: "success",
          identityToken: credential.identityToken,
          email: credential.email,
          fullName: credential.fullName,
        };
      },
      exchange: (prompted) =>
        signInWithAppleIdToken({
          identityToken: prompted.identityToken ?? "",
          nonce: nonce.rawNonce,
          email: prompted.email,
          fullName: prompted.fullName,
        }),
    });
    await finish(outcome);
  };

  return (
    <PartyScreen
      pill={model.pill}
      hero="signin"
      showBack
      onBack={onBack}
      backLabel={model.backAccessibilityLabel}
      scroll
    >
      <Text
        className="text-black text-center font-black uppercase"
        style={{ fontSize: 21, letterSpacing: 1 }}
      >
        {model.header}
      </Text>
      <Text
        className="text-black text-center font-semibold"
        style={{ fontSize: 14, opacity: 0.8, marginTop: 8, marginBottom: 18 }}
      >
        {model.subhead}
      </Text>
      {platformClientId ? (
        <GoogleAuthRequest
          clientId={platformClientId}
          platform={Platform.OS}
          promptRef={promptRef}
          onResponse={onGoogleResponse}
        />
      ) : null}
      {controls.banner ? <InlineErrorBanner message={controls.banner} /> : null}
      {model.providers.map((provider) =>
        provider === "google" ? (
          <GoogleSignInButton
            key="google"
            onPress={() => {
              void onGoogle();
            }}
            loading={controls.googleLoading}
            disabled={controls.locked && !controls.googleLoading}
          />
        ) : (
          <AppleSignInButton
            key="apple"
            onPress={() => {
              void onApple();
            }}
            loading={controls.appleLoading}
            disabled={controls.locked && !controls.appleLoading}
          />
        ),
      )}
      <Text className="text-black text-center text-xl font-black mb-4 mt-2 opacity-70">
        {model.divider}
      </Text>
      <RetroButton
        title={`${model.emailCtaLines[0]}\n${model.emailCtaLines[1]}`}
        variant="primary"
        labelColorClass="text-black"
        titleFontSize={19}
        numberOfLines={2}
        letterSpacing={0.4}
        disabled={controls.locked}
        dimmed={controls.locked}
        onPress={() => router.push(model.emailRoute as never)}
      />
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
    </PartyScreen>
  );
}
