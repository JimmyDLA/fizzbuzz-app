/**
 * Single Player sign-in copy, validation, and provider-button rules.
 * Product decisions (Dec 17): no guest play, Google above Apple, no Apple on
 * Android, no Terms note, forgot-password included, placeholder home after sign-in.
 */

import { AuthRequestError, type AuthErrorCode, type AuthUser } from "./authApi";
import {
  BACK_TO_MODE_SELECT_A11Y,
  MODE_DIVIDER,
  MODE_SINGLE_TITLE,
  SINGLE_HOME_ROUTE,
  SINGLE_ROUTE,
} from "./modeSelect";

export const SIGNUP_ROUTE = "/single/signup" as const;
export const LOGIN_ROUTE = "/single/login" as const;
export const FORGOT_PASSWORD_ROUTE = "/single/forgot-password" as const;
export const RESET_PASSWORD_ROUTE = "/single/reset-password" as const;

export const SAVE_PROGRESS_TITLE = "SAVE YOUR PROGRESS";
export const SAVE_PROGRESS_SUBHEAD = "Sign in to play Single Player.";
export const GOOGLE_LABEL = "Sign in with Google";
export const APPLE_LABEL = "Sign in with Apple";
export const EMAIL_CTA_LINES = ["CREATE ACCOUNT", "WITH EMAIL"] as const;
export const CREATE_ACCOUNT_TITLE = "CREATE ACCOUNT";
export const LOG_IN_TITLE = "LOG IN";
export const FORGOT_PASSWORD_TITLE = "FORGOT PASSWORD";
export const RESET_PASSWORD_TITLE = "RESET PASSWORD";
export const SIGN_OUT_TITLE = "SIGN OUT";

export const EMAIL_PLACEHOLDER = "you@example.com";
export const SIGNUP_PASSWORD_PLACEHOLDER = "8+ characters";
export const LOGIN_PASSWORD_PLACEHOLDER = "Your password";
export const RESET_PASSWORD_PLACEHOLDER = "8+ characters";

export const EMAIL_LABEL = "EMAIL";
export const PASSWORD_LABEL = "PASSWORD";

export const INVALID_EMAIL_MESSAGE = "Enter a valid email address.";
export const PASSWORD_TOO_SHORT_MESSAGE = "Use at least 8 characters.";
export const PASSWORD_TOO_LONG_MESSAGE = "Use at most 1024 characters.";
export const EMAIL_EXISTS_LEAD = "That email already has an account.";
export const EMAIL_EXISTS_LINK = "Log in";
export const EMAIL_EXISTS_TAIL = "instead.";
export const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect.";
export const FORGOT_PASSWORD_MESSAGE = "Check your email for a reset link.";
export const CONFIRM_EMAIL_MESSAGE = "Check your email to confirm your account.";
export const EMAIL_NOT_CONFIRMED_MESSAGE = "Confirm your email before logging in.";
export const PASSWORD_UPDATED_MESSAGE = "Password updated.";
export const RESET_LINK_INVALID_MESSAGE = "This reset link is invalid or has expired.";
export const OAUTH_ERROR_MESSAGE = "COULDN'T SIGN IN. CHECK YOUR CONNECTION AND TRY AGAIN.";

function isDevBuild(): boolean {
  return typeof __DEV__ !== "undefined" && __DEV__;
}

/** Dev-only auth failure log. Never pass tokens, nonces, or other secrets. */
export function logDevAuthFailure(scope: string, error: unknown): void {
  if (!isDevBuild()) return;
  const name = error instanceof Error ? error.name : typeof error;
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`[single-auth] ${scope} failed: ${name}: ${message}`);
}

export const COMING_SOON_TITLE = "SOLO PLAY IS ON THE WAY";
export const COMING_SOON_BODY = "Quick mini-games are coming soon.";

export const BACK_TO_SIGN_IN_A11Y = "Back to sign in";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 1024;
export const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Google and Apple share one face. The Apple shadow is drawn by a wrapper
 * so the native button is not restyled.
 */
export const PROVIDER_BUTTON_STYLE = {
  faceHeight: 60,
  radius: 16,
  borderWidth: 3,
  shadowOffset: 4,
  fontSize: 19,
  fontWeight: "600" as const,
  googleFill: "#FFFFFF",
  googleText: "#1F1F1F",
  appleFill: "#000000",
  appleText: "#FFFFFF",
} as const;

export type ProviderId = "google" | "apple";

/** iOS shows Google then Apple. Android and web show Google only. */
export function visibleProviders(platform: string): ProviderId[] {
  if (platform === "ios") return ["google", "apple"];
  return ["google"];
}

export function showsAppleSignIn(platform: string): boolean {
  return visibleProviders(platform).includes("apple");
}

export type GoogleClientConfig = {
  iosClientId?: string;
  androidClientId?: string;
  webClientId?: string;
};

export function readGoogleClientConfig(env: {
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?: string;
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?: string;
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?: string;
}): GoogleClientConfig {
  const trim = (value: string | undefined) => {
    const next = value?.trim();
    return next ? next : undefined;
  };
  return {
    iosClientId: trim(env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    androidClientId: trim(env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID),
    webClientId: trim(env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  };
}

/** iOS needs the iOS client id. Android needs the Android client id. The web client id is not required for either. */
export function googleSignInConfigured(config: GoogleClientConfig, platform: string): boolean {
  if (platform === "ios") return Boolean(config.iosClientId);
  if (platform === "android") return Boolean(config.androidClientId);
  return Boolean(config.webClientId);
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function emailError(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return INVALID_EMAIL_MESSAGE;
  }
  return null;
}

export function signupPasswordError(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return PASSWORD_TOO_SHORT_MESSAGE;
  if (password.length > MAX_PASSWORD_LENGTH) return PASSWORD_TOO_LONG_MESSAGE;
  return null;
}

export type FieldErrors = {
  email?: string;
  password?: string;
};

export function validateSignup(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const emailMessage = emailError(email);
  const passwordMessage = signupPasswordError(password);
  if (emailMessage) errors.email = emailMessage;
  if (passwordMessage) errors.password = passwordMessage;
  return errors;
}

export function validateLogin(email: string): FieldErrors {
  const message = emailError(email);
  return message ? { email: message } : {};
}

export function validateForgotPassword(email: string): FieldErrors {
  return validateLogin(email);
}

export function validateResetPassword(password: string): FieldErrors {
  const message = signupPasswordError(password);
  return message ? { password: message } : {};
}

export type SignInPhase =
  | { status: "idle" }
  | { status: "loading"; provider: ProviderId | "email" }
  | { status: "error"; message: string };

export function beginSignIn(
  phase: SignInPhase,
  provider: ProviderId | "email",
): SignInPhase | "ignored" {
  if (phase.status === "loading") return "ignored";
  return { status: "loading", provider };
}

export function signInControls(phase: SignInPhase): {
  locked: boolean;
  googleLoading: boolean;
  appleLoading: boolean;
  emailLoading: boolean;
  banner: string | null;
} {
  const loading = phase.status === "loading";
  return {
    locked: loading,
    googleLoading: loading && phase.provider === "google",
    appleLoading: loading && phase.provider === "apple",
    emailLoading: loading && phase.provider === "email",
    banner: phase.status === "error" ? phase.message : null,
  };
}

export type ProviderPromptResult =
  | { status: "success"; idToken?: string; identityToken?: string; email?: string | null; fullName?: { givenName?: string | null; familyName?: string | null } | null }
  | { status: "cancel" }
  | { status: "error" };

export type ProviderSignInOutcome =
  | { type: "success"; token: string; user: AuthUser }
  | { type: "cancel" }
  | { type: "error"; message: string };

export function outcomeFromPrompt(result: ProviderPromptResult): "continue" | "cancel" | "error" {
  if (result.status === "cancel") return "cancel";
  if (result.status === "error") return "error";
  if (result.status === "success" && (result.idToken || result.identityToken)) return "continue";
  return "error";
}

export function phaseAfterProvider(outcome: ProviderSignInOutcome): SignInPhase {
  if (outcome.type === "cancel" || outcome.type === "success") return { status: "idle" };
  return { status: "error", message: outcome.message };
}

export type GoogleAuthResponse = {
  type: string;
  params?: Record<string, string | undefined>;
  authentication?: { idToken?: string | null } | null;
};

/** Cancel and dismiss stay on Sign-In with no banner. A missing ID token is a failure. */
export function readGoogleIdToken(response: GoogleAuthResponse | null | undefined): ProviderPromptResult {
  if (!response || response.type === "cancel" || response.type === "dismiss") {
    return { status: "cancel" };
  }
  if (response.type !== "success") return { status: "error" };
  const idToken = response.authentication?.idToken || response.params?.id_token || "";
  if (!idToken) return { status: "error" };
  return { status: "success", idToken };
}

export function readAppleError(error: { code?: string } | null | undefined): "cancel" | "error" {
  if (error?.code === "ERR_REQUEST_CANCELED") return "cancel";
  return "error";
}

export type EmailExistsError = {
  email: string;
  loginLink: true;
  linkLabel: typeof EMAIL_EXISTS_LINK;
  tail: typeof EMAIL_EXISTS_TAIL;
};

export type FormSubmitResult =
  | { type: "success"; token: string; user: AuthUser; next: typeof SINGLE_HOME_ROUTE }
  | { type: "confirm"; message: typeof CONFIRM_EMAIL_MESSAGE }
  | { type: "fields"; errors: FieldErrors; emailExists?: EmailExistsError }
  | { type: "message"; message: string }
  | { type: "banner"; message: string };

function oauthBanner(error: unknown): string {
  if (error instanceof AuthRequestError && error.code === "NETWORK") return OAUTH_ERROR_MESSAGE;
  return OAUTH_ERROR_MESSAGE;
}

function fieldErrorForCode(code: AuthErrorCode, message: string): FieldErrors | null {
  if (code === "INVALID_EMAIL") return { email: message || INVALID_EMAIL_MESSAGE };
  if (code === "PASSWORD_TOO_SHORT") return { password: message || PASSWORD_TOO_SHORT_MESSAGE };
  if (code === "PASSWORD_TOO_LONG") return { password: message || PASSWORD_TOO_LONG_MESSAGE };
  return null;
}

export function presentAuthError(error: unknown): FormSubmitResult {
  if (error instanceof AuthRequestError) {
    if (error.code === "EMAIL_EXISTS") {
      return {
        type: "fields",
        errors: {},
        emailExists: {
          email: EMAIL_EXISTS_LEAD,
          loginLink: true,
          linkLabel: EMAIL_EXISTS_LINK,
          tail: EMAIL_EXISTS_TAIL,
        },
      };
    }
    if (error.code === "INVALID_CREDENTIALS") {
      return { type: "message", message: error.message || INVALID_CREDENTIALS_MESSAGE };
    }
    if (error.code === "EMAIL_NOT_CONFIRMED") {
      return { type: "message", message: error.message || EMAIL_NOT_CONFIRMED_MESSAGE };
    }
    const fields = fieldErrorForCode(error.code, error.message);
    if (fields) return { type: "fields", errors: fields };
    if (error.code === "INVALID_OR_EXPIRED_TOKEN") {
      return { type: "message", message: error.message || RESET_LINK_INVALID_MESSAGE };
    }
    if (
      error.code === "INVALID_TOKEN" ||
      error.code === "PROVIDER_NOT_CONFIGURED" ||
      error.code === "PROVIDER_UNAVAILABLE" ||
      error.code === "NETWORK"
    ) {
      return { type: "banner", message: OAUTH_ERROR_MESSAGE };
    }
  }
  return { type: "banner", message: OAUTH_ERROR_MESSAGE };
}

export async function runEmailSignup(input: {
  email: string;
  password: string;
  signup: (
    body: { email: string; password: string },
  ) => Promise<{ token: string; user: AuthUser } | { confirm: true }>;
}): Promise<FormSubmitResult> {
  const errors = validateSignup(input.email, input.password);
  if (errors.email || errors.password) return { type: "fields", errors };
  try {
    const session = await input.signup({
      email: normalizeEmail(input.email),
      password: input.password,
    });
    if ("confirm" in session) return { type: "confirm", message: CONFIRM_EMAIL_MESSAGE };
    return { type: "success", ...session, next: SINGLE_HOME_ROUTE };
  } catch (error) {
    return presentAuthError(error);
  }
}

export async function runEmailLogin(input: {
  email: string;
  password: string;
  login: (body: { email: string; password: string }) => Promise<{ token: string; user: AuthUser }>;
}): Promise<FormSubmitResult> {
  const errors = validateLogin(input.email);
  if (errors.email) return { type: "fields", errors };
  try {
    const session = await input.login({
      email: normalizeEmail(input.email),
      password: input.password,
    });
    return { type: "success", ...session, next: SINGLE_HOME_ROUTE };
  } catch (error) {
    return presentAuthError(error);
  }
}

export async function runForgotPassword(input: {
  email: string;
  request: (body: { email: string }) => Promise<{ message: string }>;
}): Promise<
  | { type: "sent"; message: typeof FORGOT_PASSWORD_MESSAGE }
  | { type: "fields"; errors: FieldErrors }
  | { type: "banner"; message: string }
> {
  const errors = validateForgotPassword(input.email);
  if (errors.email) return { type: "fields", errors };
  try {
    await input.request({ email: normalizeEmail(input.email) });
    return { type: "sent", message: FORGOT_PASSWORD_MESSAGE };
  } catch (error) {
    if (error instanceof AuthRequestError && error.code === "INVALID_EMAIL") {
      return { type: "fields", errors: { email: error.message || INVALID_EMAIL_MESSAGE } };
    }
    return { type: "banner", message: OAUTH_ERROR_MESSAGE };
  }
}

export async function runResetPassword(input: {
  token: string;
  password: string;
  reset: (body: { token: string; password: string }) => Promise<{ message: string }>;
}): Promise<
  | { type: "updated"; message: typeof PASSWORD_UPDATED_MESSAGE }
  | { type: "fields"; errors: FieldErrors }
  | { type: "message"; message: string }
> {
  if (!input.token.trim()) return { type: "message", message: RESET_LINK_INVALID_MESSAGE };
  const errors = validateResetPassword(input.password);
  if (errors.password) return { type: "fields", errors };
  try {
    await input.reset({ token: input.token, password: input.password });
    return { type: "updated", message: PASSWORD_UPDATED_MESSAGE };
  } catch (error) {
    const presented = presentAuthError(error);
    if (presented.type === "fields") return presented;
    if (presented.type === "message") return presented;
    return { type: "message", message: RESET_LINK_INVALID_MESSAGE };
  }
}

export async function runProviderSignIn(input: {
  prompt: () => Promise<ProviderPromptResult>;
  exchange: (prompt: ProviderPromptResult & { status: "success" }) => Promise<{ token: string; user: AuthUser }>;
}): Promise<ProviderSignInOutcome> {
  let prompted: ProviderPromptResult;
  try {
    prompted = await input.prompt();
  } catch (error) {
    if (readAppleError(error as { code?: string }) === "cancel") return { type: "cancel" };
    logDevAuthFailure("provider prompt", error);
    return { type: "error", message: OAUTH_ERROR_MESSAGE };
  }
  const gate = outcomeFromPrompt(prompted);
  if (gate === "cancel") return { type: "cancel" };
  if (gate === "error") return { type: "error", message: OAUTH_ERROR_MESSAGE };
  try {
    const session = await input.exchange(prompted as ProviderPromptResult & { status: "success" });
    return { type: "success", token: session.token, user: session.user };
  } catch (error) {
    logDevAuthFailure("provider exchange", error);
    return { type: "error", message: oauthBanner(error) };
  }
}

export function accountSummary(user: AuthUser): { email: string; providerLabel: string } {
  const providerLabel =
    user.provider === "google" ? "Google" : user.provider === "apple" ? "Apple" : "Email";
  return {
    email: user.email ?? `Signed in with ${providerLabel}`,
    providerLabel,
  };
}

export type SignInCardModel = {
  header: typeof SAVE_PROGRESS_TITLE;
  subhead: typeof SAVE_PROGRESS_SUBHEAD;
  providers: ProviderId[];
  showsApple: boolean;
  providerStyle: typeof PROVIDER_BUTTON_STYLE;
  googleLabel: typeof GOOGLE_LABEL;
  appleLabel: typeof APPLE_LABEL;
  divider: typeof MODE_DIVIDER;
  emailCtaLines: typeof EMAIL_CTA_LINES;
  emailRoute: typeof SIGNUP_ROUTE;
  footerLead: string;
  footerLink: string;
  footerRoute: typeof LOGIN_ROUTE;
  backAccessibilityLabel: typeof BACK_TO_MODE_SELECT_A11Y;
  backFallback: "/";
  pill: typeof MODE_SINGLE_TITLE;
  oauthError: typeof OAUTH_ERROR_MESSAGE;
};

export function signInCardModel(platform: string): SignInCardModel {
  const providers = visibleProviders(platform);
  return {
    header: SAVE_PROGRESS_TITLE,
    subhead: SAVE_PROGRESS_SUBHEAD,
    providers,
    showsApple: providers.includes("apple"),
    providerStyle: PROVIDER_BUTTON_STYLE,
    googleLabel: GOOGLE_LABEL,
    appleLabel: APPLE_LABEL,
    divider: MODE_DIVIDER,
    emailCtaLines: EMAIL_CTA_LINES,
    emailRoute: SIGNUP_ROUTE,
    footerLead: "Already have an account? ",
    footerLink: "Log in",
    footerRoute: LOGIN_ROUTE,
    backAccessibilityLabel: BACK_TO_MODE_SELECT_A11Y,
    backFallback: "/",
    pill: MODE_SINGLE_TITLE,
    oauthError: OAUTH_ERROR_MESSAGE,
  };
}

export type AuthFormModel = {
  mode: "signup" | "login";
  title: string;
  pill: typeof MODE_SINGLE_TITLE;
  emailPlaceholder: typeof EMAIL_PLACEHOLDER;
  passwordPlaceholder: string;
  passwordContentType: "newPassword" | "password";
  cta: string;
  showsLegalNote: false;
  legalNote: null;
  showsForgotPassword: boolean;
  forgotPasswordRoute: typeof FORGOT_PASSWORD_ROUTE;
  showsFooter: boolean;
  footerLead: string | null;
  footerLink: string | null;
  footerRoute: typeof SIGNUP_ROUTE | typeof LOGIN_ROUTE | null;
  backAccessibilityLabel: typeof BACK_TO_SIGN_IN_A11Y;
  backFallback: typeof SINGLE_ROUTE;
};

export function signupFormModel(): AuthFormModel {
  return {
    mode: "signup",
    title: CREATE_ACCOUNT_TITLE,
    pill: MODE_SINGLE_TITLE,
    emailPlaceholder: EMAIL_PLACEHOLDER,
    passwordPlaceholder: SIGNUP_PASSWORD_PLACEHOLDER,
    passwordContentType: "newPassword",
    cta: CREATE_ACCOUNT_TITLE,
    showsLegalNote: false,
    legalNote: null,
    showsForgotPassword: false,
    forgotPasswordRoute: FORGOT_PASSWORD_ROUTE,
    showsFooter: true,
    footerLead: "Already have an account? ",
    footerLink: "Log in",
    footerRoute: LOGIN_ROUTE,
    backAccessibilityLabel: BACK_TO_SIGN_IN_A11Y,
    backFallback: SINGLE_ROUTE,
  };
}

export function loginFormModel(): AuthFormModel {
  return {
    mode: "login",
    title: LOG_IN_TITLE,
    pill: MODE_SINGLE_TITLE,
    emailPlaceholder: EMAIL_PLACEHOLDER,
    passwordPlaceholder: LOGIN_PASSWORD_PLACEHOLDER,
    passwordContentType: "password",
    cta: LOG_IN_TITLE,
    showsLegalNote: false,
    legalNote: null,
    showsForgotPassword: true,
    forgotPasswordRoute: FORGOT_PASSWORD_ROUTE,
    showsFooter: false,
    footerLead: null,
    footerLink: null,
    footerRoute: null,
    backAccessibilityLabel: BACK_TO_SIGN_IN_A11Y,
    backFallback: SINGLE_ROUTE,
  };
}

export function singleHomeModel(user: AuthUser): {
  pill: typeof MODE_SINGLE_TITLE;
  title: typeof COMING_SOON_TITLE;
  body: typeof COMING_SOON_BODY;
  account: ReturnType<typeof accountSummary>;
  signOutTitle: typeof SIGN_OUT_TITLE;
  backFallback: "/";
  signedOutRoute: typeof SINGLE_ROUTE;
} {
  return {
    pill: MODE_SINGLE_TITLE,
    title: COMING_SOON_TITLE,
    body: COMING_SOON_BODY,
    account: accountSummary(user),
    signOutTitle: SIGN_OUT_TITLE,
    backFallback: "/",
    signedOutRoute: SINGLE_ROUTE,
  };
}
