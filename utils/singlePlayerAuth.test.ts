import { AuthRequestError, type AuthUser } from "./authApi";
import {
  APPLE_LABEL,
  EMAIL_CTA_LINES,
  CONFIRM_EMAIL_MESSAGE,
  EMAIL_NOT_CONFIRMED_MESSAGE,
  FORGOT_PASSWORD_MESSAGE,
  GOOGLE_LABEL,
  INVALID_CREDENTIALS_MESSAGE,
  OAUTH_ERROR_MESSAGE,
  PROVIDER_BUTTON_STYLE,
  SAVE_PROGRESS_SUBHEAD,
  SAVE_PROGRESS_TITLE,
  accountSummary,
  beginSignIn,
  emailError,
  googleSignInConfigured,
  loginFormModel,
  phaseAfterProvider,
  readAppleError,
  readGoogleClientConfig,
  readGoogleIdToken,
  runEmailLogin,
  runEmailSignup,
  runForgotPassword,
  runProviderSignIn,
  runResetPassword,
  showsAppleSignIn,
  signInCardModel,
  signInControls,
  signupFormModel,
  signupPasswordError,
  singleHomeModel,
  visibleProviders,
} from "./singlePlayerAuth";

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

const user: AuthUser = { id: "user-1", email: "player@example.com", provider: "email" };

const ios = signInCardModel("ios");
assertDeepEqual(ios.providers, ["google", "apple"], "ios provider order");
assertEqual(ios.showsApple, true, "ios shows apple");
assertEqual(visibleProviders("ios")[0], "google", "google is first");
assertEqual(showsAppleSignIn("android"), false, "android hides apple");
assertDeepEqual(visibleProviders("android"), ["google"], "android providers");
assertDeepEqual(signInCardModel("web").providers, ["google"], "web hides apple");
assertEqual(ios.header, SAVE_PROGRESS_TITLE, "sign-in header");
assertEqual(ios.subhead, SAVE_PROGRESS_SUBHEAD, "sign-in subhead");
assertEqual(ios.googleLabel, GOOGLE_LABEL, "google wording");
assertEqual(ios.appleLabel, APPLE_LABEL, "apple wording");
assertEqual(ios.googleLabel, "Sign in with Google", "google title case");
assertEqual(ios.appleLabel, "Sign in with Apple", "apple title case");
assertDeepEqual(ios.emailCtaLines, EMAIL_CTA_LINES, "email cta lines");
assertEqual(ios.providerStyle, PROVIDER_BUTTON_STYLE, "both providers share one style object");
assertEqual(PROVIDER_BUTTON_STYLE.faceHeight, 60, "provider face height");
assertEqual(PROVIDER_BUTTON_STYLE.radius, 16, "provider radius");
assertEqual(PROVIDER_BUTTON_STYLE.borderWidth, 3, "provider border");
assertEqual(PROVIDER_BUTTON_STYLE.shadowOffset, 4, "provider shadow");
assertEqual(ios.backAccessibilityLabel, "Back to mode select", "sign-in back label");
assertEqual(ios.backFallback, "/", "sign-in back target");

const signup = signupFormModel();
assertEqual(signup.showsLegalNote, false, "signup omits the terms note");
assertEqual(signup.legalNote, null, "no legal copy");
assertEqual(signup.emailPlaceholder, "you@example.com", "email placeholder");
assertEqual(signup.passwordPlaceholder, "8+ characters", "signup password placeholder");
assertEqual(signup.passwordContentType, "newPassword", "signup password content type");
assertEqual(signup.showsForgotPassword, false, "signup has no forgot link");
assertEqual(signup.showsFooter, true, "signup keeps the log-in footer");
assertEqual(signup.footerLead, "Already have an account? ", "signup footer lead");
assertEqual(signup.footerLink, "Log in", "signup footer");
assertEqual(signup.footerRoute, "/single/login", "signup footer route");
assertEqual(signup.backAccessibilityLabel, "Back to sign in", "signup back label");
assertEqual(signup.cta, "CREATE ACCOUNT", "signup cta");

const login = loginFormModel();
assertEqual(login.title, "LOG IN", "login title");
assertEqual(login.passwordPlaceholder, "Your password", "login password placeholder");
assertEqual(login.passwordContentType, "password", "login password content type");
assertEqual(login.showsForgotPassword, true, "login shows forgot password");
assertEqual(login.forgotPasswordRoute, "/single/forgot-password", "forgot route");
assertEqual(login.showsFooter, false, "login hides the sign-up footer");
assertEqual(login.footerLead, null, "login has no footer lead");
assertEqual(login.footerLink, null, "login has no footer link");
assertEqual(login.footerRoute, null, "login has no footer route");
assertEqual(login.cta, "LOG IN", "login cta");
assertEqual(login.showsLegalNote, false, "login has no terms note");

assertEqual(emailError("not-an-email"), "Enter a valid email address.", "bad email");
assertEqual(emailError("  Player@Example.com "), null, "email is trimmed");
assertEqual(signupPasswordError("short"), "Use at least 8 characters.", "short password");
assertEqual(signupPasswordError("long-enough"), null, "ok password");
assertEqual(signupPasswordError("x".repeat(1025)), "Use at most 1024 characters.", "long password");

const idle = { status: "idle" } as const;
const loading = beginSignIn(idle, "google");
assertDeepEqual(loading, { status: "loading", provider: "google" }, "starts google");
assertEqual(beginSignIn(loading as { status: "loading"; provider: "google" }, "apple"), "ignored", "no double submit");
const controls = signInControls({ status: "loading", provider: "apple" });
assertEqual(controls.locked, true, "options lock while loading");
assertEqual(controls.appleLoading, true, "apple spinner");
assertEqual(controls.googleLoading, false, "google is not the spinner");
assertEqual(controls.banner, null, "loading has no banner");
assertEqual(
  signInControls({ status: "error", message: OAUTH_ERROR_MESSAGE }).banner,
  OAUTH_ERROR_MESSAGE,
  "failure banner",
);
assertEqual(
  phaseAfterProvider({ type: "cancel" }).status,
  "idle",
  "cancel clears the banner",
);
assertEqual(
  phaseAfterProvider({ type: "error", message: OAUTH_ERROR_MESSAGE }).status,
  "error",
  "failure keeps the banner",
);

assertDeepEqual(readGoogleIdToken({ type: "cancel" }), { status: "cancel" }, "google cancel");
assertDeepEqual(readGoogleIdToken({ type: "dismiss" }), { status: "cancel" }, "google dismiss");
assertDeepEqual(readGoogleIdToken(null), { status: "cancel" }, "google missing response");
assertDeepEqual(
  readGoogleIdToken({ type: "success", authentication: { idToken: "gid" } }),
  { status: "success", idToken: "gid" },
  "google id token",
);
assertEqual(readGoogleIdToken({ type: "success", params: {} }).status, "error", "google without a token");
assertEqual(readAppleError({ code: "ERR_REQUEST_CANCELED" }), "cancel", "apple cancel");
assertEqual(readAppleError({ code: "ERR_REQUEST_FAILED" }), "error", "apple failure");

const config = readGoogleClientConfig({
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: " ios ",
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: "",
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: "web",
});
assertEqual(config.iosClientId, "ios", "ios client id is trimmed");
assertEqual(config.androidClientId, undefined, "blank android id is unset");
assertEqual(googleSignInConfigured(config, "ios"), true, "ios configured");
assertEqual(googleSignInConfigured(config, "android"), false, "android needs its client id");
assertEqual(googleSignInConfigured({ androidClientId: "and" }, "android"), true, "android id is enough");
assertEqual(googleSignInConfigured({ webClientId: "web" }, "android"), false, "web id does not configure android");

async function main(): Promise<void> {
  const created = await runEmailSignup({
    email: "  Player@Example.com ",
    password: "long-enough",
    signup: async (body) => {
      assertEqual(body.email, "player@example.com", "signup normalizes email");
      assertEqual(body.password, "long-enough", "signup keeps the password");
      return { token: "t", user };
    },
  });
  assertEqual(created.type, "success", "signup success");
  if (created.type === "success") assertEqual(created.next, "/single/home", "signup goes home");

  const pending = await runEmailSignup({
    email: "player@example.com",
    password: "long-enough",
    signup: async () => ({ confirm: true }),
  });
  assertDeepEqual(
    pending,
    { type: "confirm", message: CONFIRM_EMAIL_MESSAGE },
    "signup confirmation copy",
  );

  const invalid = await runEmailSignup({
    email: "nope",
    password: "short",
    signup: async () => {
      throw new Error("should not call");
    },
  });
  assertDeepEqual(
    invalid,
    {
      type: "fields",
      errors: {
        email: "Enter a valid email address.",
        password: "Use at least 8 characters.",
      },
    },
    "signup validation",
  );

  const taken = await runEmailSignup({
    email: "player@example.com",
    password: "long-enough",
    signup: async () => {
      throw new AuthRequestError("EMAIL_EXISTS", "That email already has an account.", 409);
    },
  });
  assertEqual(taken.type, "fields", "exists is a field error");
  if (taken.type === "fields") {
    assertEqual(taken.emailExists?.loginLink, true, "exists offers log in");
    assertEqual(taken.emailExists?.linkLabel, "Log in", "exists link label");
    assertEqual(taken.emailExists?.email, "That email already has an account.", "exists lead");
  }

  const badLogin = await runEmailLogin({
    email: "player@example.com",
    password: "wrong-password",
    login: async () => {
      throw new AuthRequestError("INVALID_CREDENTIALS", INVALID_CREDENTIALS_MESSAGE, 401);
    },
  });
  assertDeepEqual(badLogin, { type: "message", message: INVALID_CREDENTIALS_MESSAGE }, "login failure copy");

  const unconfirmed = await runEmailLogin({
    email: "player@example.com",
    password: "long-enough",
    login: async () => {
      throw new AuthRequestError("EMAIL_NOT_CONFIRMED", EMAIL_NOT_CONFIRMED_MESSAGE, 400);
    },
  });
  assertDeepEqual(
    unconfirmed,
    { type: "message", message: EMAIL_NOT_CONFIRMED_MESSAGE },
    "unconfirmed login copy",
  );

  const known = await runForgotPassword({
    email: "player@example.com",
    request: async () => ({ message: FORGOT_PASSWORD_MESSAGE }),
  });
  const unknown = await runForgotPassword({
    email: "missing@example.com",
    request: async () => ({ message: FORGOT_PASSWORD_MESSAGE }),
  });
  assertDeepEqual(known, { type: "sent", message: FORGOT_PASSWORD_MESSAGE }, "known email");
  assertDeepEqual(unknown, unknown && known, "unknown email uses the same message");
  assertEqual(
    (known as { message: string }).message,
    "Check your email for a reset link.",
    "reset confirmation copy",
  );

  const badForgot = await runForgotPassword({
    email: "nope",
    request: async () => ({ message: "nope" }),
  });
  assertEqual(badForgot.type, "fields", "forgot password validates email");

  const reset = await runResetPassword({
    token: "reset-token",
    password: "long-enough",
    reset: async (body) => {
      assertEqual(body.token, "reset-token", "reset token");
      return { message: "Password updated." };
    },
  });
  assertDeepEqual(reset, { type: "updated", message: "Password updated." }, "password updated");

  const cancelled = await runProviderSignIn({
    prompt: async () => ({ status: "cancel" }),
    exchange: async () => {
      throw new Error("should not exchange");
    },
  });
  assertEqual(cancelled.type, "cancel", "provider cancel");
  assertEqual(phaseAfterProvider(cancelled).status, "idle", "cancel shows no banner");

  const failed = await runProviderSignIn({
    prompt: async () => ({ status: "error" }),
    exchange: async () => ({ token: "t", user }),
  });
  assertDeepEqual(failed, { type: "error", message: OAUTH_ERROR_MESSAGE }, "provider failure banner");

  const appleCancel = await runProviderSignIn({
    prompt: async () => {
      const error = new Error("canceled") as Error & { code: string };
      error.code = "ERR_REQUEST_CANCELED";
      throw error;
    },
    exchange: async () => ({ token: "t", user }),
  });
  assertEqual(appleCancel.type, "cancel", "thrown apple cancel");

  const offline = await runProviderSignIn({
    prompt: async () => ({ status: "success", idToken: "gid" }),
    exchange: async () => {
      throw new AuthRequestError("NETWORK", "offline", 0);
    },
  });
  assertEqual(offline.type, "error", "offline provider");
  if (offline.type === "error") assertEqual(offline.message, OAUTH_ERROR_MESSAGE, "offline banner");

  const unconfigured = await runProviderSignIn({
    prompt: async () => ({ status: "success", identityToken: "aid" }),
    exchange: async () => {
      throw new AuthRequestError("PROVIDER_NOT_CONFIGURED", "Apple sign-in is not configured on the server.", 503);
    },
  });
  if (unconfigured.type === "error") {
    assertEqual(unconfigured.message, OAUTH_ERROR_MESSAGE, "unconfigured uses the banner");
  }

  const home = singleHomeModel({ id: "user-1", email: null, provider: "apple" });
  assertEqual(home.title, "SOLO PLAY IS ON THE WAY", "coming soon title");
  assertEqual(home.account.email, "Signed in with Apple", "missing email still names the provider");
  assertEqual(home.account.providerLabel, "Apple", "provider label");
  assertEqual(home.signOutTitle, "SIGN OUT", "sign out label");
  assertEqual(home.signedOutRoute, "/single", "sign out returns to sign-in");
  assertEqual(home.backFallback, "/", "home back goes to mode select");
  assertEqual(accountSummary(user).providerLabel, "Email", "email provider label");

  console.log("singlePlayerAuth.test.ts passed");
}

void main();
