/**
 * Google's installed-app OAuth request.
 *
 * An iOS (and Android) OAuth client does not have a redirect URI field in
 * Cloud Console. It only accepts the reversed client id:
 * `com.googleusercontent.apps.<prefix>:/...`.
 *
 * `expo-auth-session`'s default is `${bundleId}:/oauthredirect`
 * (`com.jimmydla.fizzbuzz:/oauthredirect`). Google answers that with a generic
 * HTTP 400 ("The server cannot process the request because it is malformed")
 * on accounts.google.com, before any redirect.
 *
 * iOS sign-in needs only EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID.
 * Android sign-in needs only EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID.
 * The web client id is not part of this request and is not required.
 *
 * This file is plain CommonJS so `app.config.ts` can load it at prebuild.
 */

const GOOGLE_CLIENT_SUFFIX = ".apps.googleusercontent.com";
const GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";

/** Same scopes `expo-auth-session/providers/google` forces on. `openid` is what makes the code exchange return an id_token. */
const GOOGLE_AUTH_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/userinfo.email",
];

const GOOGLE_REDIRECT_PATH = "/oauth2redirect/google";
const PLACEHOLDER_MARK = "placeholder";

function missingGoogleClientMessage(platform) {
  if (platform === "ios") {
    return "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is missing. Add it to .env, then rebuild with `npx expo prebuild --clean` and `npx expo run:ios`. iOS Google sign-in does not use EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, and the iOS OAuth client has no redirect URI to paste into Cloud Console.";
  }
  if (platform === "android") {
    return "EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID is missing. Add it to .env, then rebuild with `npx expo prebuild --clean` and `npx expo run:android`. Android Google sign-in does not use EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID. The Android OAuth client needs the package name and SHA-1; it has no redirect URI field.";
  }
  return "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is missing.";
}

/**
 * `123-abc.apps.googleusercontent.com` → `com.googleusercontent.apps.123-abc`.
 * Throws a setup error when the id is missing or not a Google client id.
 */
function reversedGoogleClientScheme(clientId) {
  const trimmed = clientId?.trim() ?? "";
  if (!trimmed) {
    throw new Error(missingGoogleClientMessage("ios"));
  }
  if (trimmed.includes(PLACEHOLDER_MARK)) {
    throw new Error(
      "Refusing a placeholder Google client id. Set the real EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID or EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID.",
    );
  }
  if (!trimmed.endsWith(GOOGLE_CLIENT_SUFFIX)) {
    throw new Error(
      `Google client id must end with ${GOOGLE_CLIENT_SUFFIX} so the reversed URL scheme can be derived. Got "${trimmed}".`,
    );
  }
  const prefix = trimmed.slice(0, -GOOGLE_CLIENT_SUFFIX.length);
  if (!prefix || prefix.includes(".")) {
    throw new Error(
      `Google client id "${trimmed}" has an unexpected shape. Expected <id>${GOOGLE_CLIENT_SUFFIX}.`,
    );
  }
  return `com.googleusercontent.apps.${prefix}`;
}

/** Redirect Google actually authorizes for an installed-app client. */
function googleInstalledAppRedirectUri(clientId) {
  return `${reversedGoogleClientScheme(clientId)}:${GOOGLE_REDIRECT_PATH}`;
}

/**
 * What we hand to `Google.useAuthRequest` on a dev client.
 * Code + PKCE (not the implicit id_token flow). The provider exchanges the
 * code and puts the id_token on `response.authentication.idToken`.
 */
function planGoogleAuthRequest(input) {
  if (input.platform === "web") {
    throw new Error("Installed-app Google sign-in is iOS and Android only.");
  }
  const clientId = input.platform === "android" ? input.androidClientId : input.iosClientId;
  if (!clientId?.trim()) {
    throw new Error(missingGoogleClientMessage(input.platform));
  }
  const redirectUri = googleInstalledAppRedirectUri(clientId);
  const hookConfig =
    input.platform === "android"
      ? { androidClientId: clientId.trim(), redirectUri, selectAccount: true }
      : { iosClientId: clientId.trim(), redirectUri, selectAccount: true };
  return {
    platform: input.platform,
    clientId: clientId.trim(),
    redirectUri,
    responseType: "code",
    usePKCE: true,
    codeChallengeMethod: "S256",
    scopes: GOOGLE_AUTH_SCOPES,
    prompt: "select_account",
    hookConfig,
  };
}

/** Query string `expo-auth-session` puts on accounts.google.com for this plan. */
function googleAuthorizationParams(plan, extras) {
  return {
    code_challenge: extras.codeChallenge,
    code_challenge_method: plan.codeChallengeMethod,
    prompt: plan.prompt,
    redirect_uri: plan.redirectUri,
    client_id: plan.clientId,
    response_type: plan.responseType,
    state: extras.state,
    scope: plan.scopes.join(" "),
  };
}

function googleAuthorizationUrl(plan, extras) {
  const params = new URLSearchParams(googleAuthorizationParams(plan, extras));
  return `${GOOGLE_AUTHORIZATION_ENDPOINT}?${params.toString()}`;
}

/** URL schemes to register so Google's redirect can reopen the dev client. */
function googleUrlSchemes(env) {
  const schemes = [];
  const ios = env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const android = env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
  if (ios) schemes.push(reversedGoogleClientScheme(ios));
  if (android) {
    const scheme = reversedGoogleClientScheme(android);
    if (!schemes.includes(scheme)) schemes.push(scheme);
  }
  if (schemes.length === 0) {
    throw new Error(
      `${missingGoogleClientMessage("ios")} For Android, set EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID instead or as well.`,
    );
  }
  return schemes;
}

/** `.env` lines. Blank lines and `#` comments are ignored. Quotes around a value are stripped. */
function parseEnvFile(source) {
  const out = {};
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

module.exports = {
  GOOGLE_CLIENT_SUFFIX,
  GOOGLE_AUTHORIZATION_ENDPOINT,
  GOOGLE_AUTH_SCOPES,
  GOOGLE_REDIRECT_PATH,
  missingGoogleClientMessage,
  reversedGoogleClientScheme,
  googleInstalledAppRedirectUri,
  planGoogleAuthRequest,
  googleAuthorizationParams,
  googleAuthorizationUrl,
  googleUrlSchemes,
  parseEnvFile,
};
