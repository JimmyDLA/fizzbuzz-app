import {
  GOOGLE_AUTHORIZATION_ENDPOINT,
  googleAuthorizationParams,
  googleAuthorizationUrl,
  googleInstalledAppRedirectUri,
  googleUrlSchemes,
  missingGoogleClientMessage,
  parseEnvFile,
  planGoogleAuthRequest,
  reversedGoogleClientScheme,
} from "./googleAuthRequest";
import { readGoogleIdToken } from "./singlePlayerAuth";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) throw new Error(`${label}: expected ${right}, got ${left}`);
}

function assertThrows(run: () => unknown, includes: string, label: string): void {
  try {
    run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(includes)) {
      throw new Error(`${label}: message "${message}" does not include "${includes}"`);
    }
    return;
  }
  throw new Error(`${label}: expected an error`);
}

const IOS_ID = "1234567890-abcdef.apps.googleusercontent.com";
const ANDROID_ID = "999888777-zzzz.apps.googleusercontent.com";

assertEqual(
  reversedGoogleClientScheme(IOS_ID),
  "com.googleusercontent.apps.1234567890-abcdef",
  "ios reversed scheme",
);
assertEqual(
  reversedGoogleClientScheme(`  ${IOS_ID}  `),
  "com.googleusercontent.apps.1234567890-abcdef",
  "scheme trims the client id",
);
assertEqual(
  googleInstalledAppRedirectUri(IOS_ID),
  "com.googleusercontent.apps.1234567890-abcdef:/oauth2redirect/google",
  "ios redirect uri",
);

assertThrows(() => reversedGoogleClientScheme(""), "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is missing", "missing id");
assertThrows(
  () => reversedGoogleClientScheme("com.jimmydla.fizzbuzz"),
  ".apps.googleusercontent.com",
  "bundle id is not a client id",
);
assertThrows(
  () => reversedGoogleClientScheme("000000000000-placeholder.apps.googleusercontent.com"),
  "placeholder",
  "placeholder client id is refused",
);

const ios = planGoogleAuthRequest({
  platform: "ios",
  iosClientId: IOS_ID,
  androidClientId: ANDROID_ID,
  webClientId: "web-client.apps.googleusercontent.com",
});
assertEqual(ios.clientId, IOS_ID, "ios uses only the ios client id");
assertEqual(ios.redirectUri, googleInstalledAppRedirectUri(IOS_ID), "ios redirect");
assertEqual(ios.responseType, "code", "ios uses the code flow");
assertEqual(ios.usePKCE, true, "ios pkce");
assertEqual(ios.codeChallengeMethod, "S256", "ios s256");
assertEqual(ios.scopes.includes("openid"), true, "openid so the exchange returns an id_token");
assertEqual(ios.hookConfig.iosClientId, IOS_ID, "hook receives the ios client id");
assertEqual(ios.hookConfig.androidClientId, undefined, "ios hook does not receive the android client id");
assertEqual(
  "webClientId" in ios.hookConfig,
  false,
  "web client id is not required and is not passed",
);
assertEqual(ios.redirectUri.includes("com.jimmydla.fizzbuzz"), false, "bundle id is not the redirect");
assertEqual(ios.redirectUri.startsWith("fizzbuzz:"), false, "app scheme is not the redirect");
assertEqual(ios.redirectUri.startsWith("exp:"), false, "exp scheme is not the redirect");

const android = planGoogleAuthRequest({
  platform: "android",
  androidClientId: ANDROID_ID,
  webClientId: "web-client.apps.googleusercontent.com",
});
assertEqual(android.clientId, ANDROID_ID, "android uses the android client id");
assertEqual(
  android.redirectUri,
  "com.googleusercontent.apps.999888777-zzzz:/oauth2redirect/google",
  "android redirect",
);
assertEqual(android.hookConfig.androidClientId, ANDROID_ID, "android hook client id");
assertEqual(android.hookConfig.iosClientId, undefined, "android hook omits the ios client id");
assertEqual(android.responseType, "code", "android code flow");
assertEqual(android.usePKCE, true, "android pkce");

assertThrows(
  () => planGoogleAuthRequest({ platform: "ios", webClientId: "web-client.apps.googleusercontent.com" }),
  "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is missing",
  "web client id does not satisfy ios",
);
assertThrows(
  () => planGoogleAuthRequest({ platform: "android", iosClientId: IOS_ID }),
  "EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID is missing",
  "ios client id does not satisfy android",
);

const params = googleAuthorizationParams(ios, { state: "state-1", codeChallenge: "challenge-1" });
assertEqual(params.client_id, IOS_ID, "authorization client_id");
assertEqual(params.redirect_uri, ios.redirectUri, "authorization redirect_uri");
assertEqual(params.response_type, "code", "authorization response_type");
assertEqual(params.code_challenge, "challenge-1", "authorization code_challenge");
assertEqual(params.code_challenge_method, "S256", "authorization code_challenge_method");
assertEqual(params.scope?.includes("openid"), true, "authorization scope");
assertEqual(params.prompt, "select_account", "authorization prompt");
assertEqual("client_secret" in params, false, "no client secret");

const url = googleAuthorizationUrl(ios, { state: "state-1", codeChallenge: "challenge-1" });
assertEqual(url.startsWith(`${GOOGLE_AUTHORIZATION_ENDPOINT}?`), true, "accounts.google.com authorization endpoint");
const parsed = new URL(url);
assertEqual(parsed.searchParams.get("redirect_uri"), ios.redirectUri, "encoded redirect survives");
assertEqual(parsed.searchParams.get("client_id"), IOS_ID, "encoded client id");
assertEqual(parsed.searchParams.get("response_type"), "code", "encoded response type");
assertEqual(parsed.searchParams.get("code_challenge"), "challenge-1", "encoded challenge");

assertDeepEqual(
  googleUrlSchemes({
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: IOS_ID,
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: ANDROID_ID,
  }),
  [
    "com.googleusercontent.apps.1234567890-abcdef",
    "com.googleusercontent.apps.999888777-zzzz",
  ],
  "both schemes are registered",
);
assertDeepEqual(
  googleUrlSchemes({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: IOS_ID }),
  ["com.googleusercontent.apps.1234567890-abcdef"],
  "ios-only env registers the ios scheme",
);
assertThrows(
  () => googleUrlSchemes({}),
  "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is missing",
  "prebuild without a client id errors",
);

assertEqual(
  missingGoogleClientMessage("ios").includes("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"),
  true,
  "ios error says the web client id is not used",
);

const exchanged = readGoogleIdToken({
  type: "success",
  authentication: { idToken: "exchanged-id-token" },
  params: { code: "auth-code" },
});
assertDeepEqual(
  exchanged,
  { status: "success", idToken: "exchanged-id-token" },
  "pkce exchange id_token is accepted",
);
assertEqual(readGoogleIdToken({ type: "cancel" }).status, "cancel", "cancel still has no banner");

const env = parseEnvFile(`
# comment
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=${IOS_ID}
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID="${ANDROID_ID}"
`);
const fileEnv = env as Record<string, string>;
assertEqual(fileEnv.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, IOS_ID, "dotenv ios id");
assertEqual(fileEnv.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID, ANDROID_ID, "dotenv strips quotes");
assertEqual(fileEnv.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, "", "blank web id stays blank");

console.log("googleAuthRequest.test.ts passed");
