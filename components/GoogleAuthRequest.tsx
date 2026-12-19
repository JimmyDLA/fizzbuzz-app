import * as Google from "expo-auth-session/providers/google";
import { useEffect, type MutableRefObject } from "react";
import { googleInstalledAppRedirectUri } from "../utils/googleAuthRequest";
import type { GoogleAuthResponse } from "../utils/singlePlayerAuth";

type Prompt = () => Promise<GoogleAuthResponse>;

/**
 * Binds `Google.useAuthRequest` to one real client id and the reversed-client-id
 * redirect. Other platforms' client ids are not passed, and there is no placeholder.
 * The provider uses the code + PKCE flow and fills `authentication.idToken` after
 * Google redirects back.
 */
export function GoogleAuthRequest({
  clientId,
  platform,
  promptRef,
  onResponse,
}: {
  clientId: string;
  platform: string;
  promptRef: MutableRefObject<Prompt | null>;
  onResponse: (response: GoogleAuthResponse | null) => void;
}) {
  const redirectUri = platform === "web" ? undefined : googleInstalledAppRedirectUri(clientId);
  const ids =
    platform === "android"
      ? { androidClientId: clientId }
      : platform === "web"
        ? { webClientId: clientId }
        : { iosClientId: clientId };

  const [request, response, promptAsync] = Google.useAuthRequest({
    ...ids,
    ...(redirectUri ? { redirectUri } : {}),
    selectAccount: true,
  });

  useEffect(() => {
    promptRef.current = request ? (promptAsync as Prompt) : null;
    return () => {
      promptRef.current = null;
    };
  }, [promptAsync, promptRef, request]);

  useEffect(() => {
    onResponse((response as GoogleAuthResponse | null) ?? null);
  }, [onResponse, response]);

  return null;
}
