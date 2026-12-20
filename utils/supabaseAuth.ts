/**
 * Single Player auth against Supabase. Email, Google, and Apple all go through
 * `getSupabaseClient()`. Guest / anonymous sign-in is not offered.
 */

import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseClient, SUPABASE_CONFIG_ERROR } from "../lib/supabase";
import {
  AuthRequestError,
  type AppleFullName,
  type AuthErrorCode,
} from "./authApi";
import { storedSessionFromSupabase } from "./supabaseSession";
import type { StoredSession } from "./sessionStorage";
import { noteOnlineSignIn } from "./onlineAnalytics";

export const CONFIRM_EMAIL_MESSAGE = "Check your email to confirm your account.";
export const EMAIL_NOT_CONFIRMED_MESSAGE = "Confirm your email before logging in.";
export const DEFAULT_DISPLAY_NAME = "Player";
export const MAX_DISPLAY_NAME_LENGTH = 32;
export const FORGOT_PASSWORD_SENT_MESSAGE = "Check your email for a reset link.";

export type ProfileUpsert = {
  user_id: string;
  display_name: string;
};

export type AuthSuccess = StoredSession;

export type EmailSignupResult =
  | { kind: "session"; session: AuthSuccess }
  | { kind: "confirm"; message: typeof CONFIRM_EMAIL_MESSAGE };

type AuthErrorLike = {
  message?: string;
  status?: number;
  code?: string;
  name?: string;
};

type QueryResult = { error: unknown };

export type ProfilesTable = {
  upsert(
    values: ProfileUpsert,
    options?: { onConflict?: string; ignoreDuplicates?: boolean },
  ): PromiseLike<QueryResult> | QueryResult;
};

export type SupabaseAuthLike = {
  auth: {
    signUp(credentials: {
      email: string;
      password: string;
      options?: { data?: { display_name?: string } };
    }): Promise<{
      data: { user: User | null; session: Session | null };
      error: AuthErrorLike | null;
    }>;
    signInWithPassword(credentials: {
      email: string;
      password: string;
    }): Promise<{
      data: { user: User | null; session: Session | null };
      error: AuthErrorLike | null;
    }>;
    signInWithIdToken(credentials: {
      provider: "google" | "apple";
      token: string;
      nonce?: string;
    }): Promise<{
      data: { user: User | null; session: Session | null };
      error: AuthErrorLike | null;
    }>;
    resetPasswordForEmail(
      email: string,
      options?: { redirectTo?: string },
    ): Promise<{ data: unknown; error: AuthErrorLike | null }>;
    updateUser(attributes: { password: string }): Promise<{
      data: { user: User | null };
      error: AuthErrorLike | null;
    }>;
    getSession(): Promise<{ data: { session: Session | null }; error: unknown }>;
  };
  from(table: "profiles"): ProfilesTable;
};

function clientOrDefault(client?: SupabaseAuthLike): SupabaseAuthLike {
  return client ?? (getSupabaseClient() as unknown as SupabaseAuthLike);
}

function readErrorMessage(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : "";
}

function readErrorStatus(error: unknown): number {
  if (!error || typeof error !== "object") return 0;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : 0;
}

function readErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

function includesAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  return needles.some((needle) => lower.includes(needle));
}

export function mapSupabaseAuthError(error: unknown): AuthRequestError {
  if (error instanceof AuthRequestError) return error;

  const message = readErrorMessage(error);
  const status = readErrorStatus(error);
  const code = readErrorCode(error);
  const combined = `${code} ${message}`.trim();

  if (
    error instanceof Error &&
    (error.message === SUPABASE_CONFIG_ERROR || error.message.includes("Supabase is not configured"))
  ) {
    return new AuthRequestError("NETWORK", error.message, 0);
  }

  if (
    includesAny(combined, [
      "network",
      "fetch",
      "failed to fetch",
      "network request failed",
      "timeout",
    ]) ||
    (error instanceof TypeError && includesAny(error.message, ["fetch", "network"]))
  ) {
    return new AuthRequestError(
      "NETWORK",
      "Couldn't sign in. Check your connection and try again.",
      0,
    );
  }

  if (
    code === "invalid_credentials" ||
    includesAny(combined, ["invalid login credentials", "invalid credentials"])
  ) {
    return new AuthRequestError("INVALID_CREDENTIALS", "Email or password is incorrect.", status || 401);
  }

  if (
    code === "email_not_confirmed" ||
    includesAny(combined, ["email not confirmed", "email_not_confirmed"])
  ) {
    return new AuthRequestError("EMAIL_NOT_CONFIRMED", EMAIL_NOT_CONFIRMED_MESSAGE, status || 400);
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    includesAny(combined, ["already registered", "already been registered", "user already exists"])
  ) {
    return new AuthRequestError("EMAIL_EXISTS", "That email already has an account.", status || 409);
  }

  if (
    code === "weak_password" ||
    includesAny(combined, ["password should be at least", "password is known to be weak"])
  ) {
    return new AuthRequestError("PASSWORD_TOO_SHORT", "Use at least 8 characters.", status || 400);
  }

  if (
    code === "validation_failed" ||
    includesAny(combined, ["unable to validate email", "invalid email", "email address is invalid"])
  ) {
    return new AuthRequestError("INVALID_EMAIL", "Enter a valid email address.", status || 400);
  }

  if (
    includesAny(combined, [
      "invalid token",
      "nonce",
      "id token",
      "bad id token",
      "unacceptable audience",
    ])
  ) {
    return new AuthRequestError("INVALID_TOKEN", message || "Invalid token.", status || 401);
  }

  if (includesAny(combined, ["provider is not enabled", "unsupported provider"])) {
    return new AuthRequestError(
      "PROVIDER_NOT_CONFIGURED",
      message || "This sign-in provider is not configured.",
      status || 503,
    );
  }

  if (
    code === "otp_expired" ||
    includesAny(combined, ["expired", "invalid or expired", "token has expired"])
  ) {
    return new AuthRequestError(
      "INVALID_OR_EXPIRED_TOKEN",
      "This reset link is invalid or has expired.",
      status || 401,
    );
  }

  const mapped: AuthErrorCode = status === 401 ? "UNAUTHORIZED" : "UNKNOWN";
  return new AuthRequestError(mapped, message || "Something went wrong.", status);
}

function throwIfError(error: unknown): void {
  if (error) throw mapSupabaseAuthError(error);
}

export function resolveDisplayName(input: {
  displayName?: string | null;
  email?: string | null;
}): string {
  const explicit = input.displayName?.trim() ?? "";
  if (explicit) return explicit.slice(0, MAX_DISPLAY_NAME_LENGTH);
  const email = input.email?.trim() ?? "";
  const at = email.indexOf("@");
  const prefix = (at >= 0 ? email.slice(0, at) : email).trim();
  if (prefix) return prefix.slice(0, MAX_DISPLAY_NAME_LENGTH);
  return DEFAULT_DISPLAY_NAME;
}

export function displayNameFromApple(fullName?: AppleFullName | null): string | null {
  if (!fullName) return null;
  const parts = [fullName.givenName, fullName.familyName]
    .map((part) => part?.trim() ?? "")
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : null;
}

export function displayNameFromUser(user: User | null | undefined, fallback?: string | null): string {
  const metadata = user?.user_metadata ?? {};
  const fromMetadata =
    (typeof metadata.display_name === "string" && metadata.display_name) ||
    (typeof metadata.full_name === "string" && metadata.full_name) ||
    (typeof metadata.name === "string" && metadata.name) ||
    fallback ||
    null;
  return resolveDisplayName({ displayName: fromMetadata, email: user?.email ?? null });
}

function requireSession(session: Session | null, user: User | null): AuthSuccess {
  const mapped = storedSessionFromSupabase(session);
  if (!mapped || !user?.id) {
    throw new AuthRequestError("UNKNOWN", "Something went wrong.", 0);
  }
  if (user.is_anonymous) {
    throw new AuthRequestError("UNAUTHORIZED", "Guest play is not available.", 401);
  }
  return mapped;
}

export async function ensureProfileRow(
  input: {
    userId: string;
    displayName?: string | null;
    email?: string | null;
  },
  client?: SupabaseAuthLike,
): Promise<void> {
  const display_name = resolveDisplayName({
    displayName: input.displayName,
    email: input.email,
  });
  try {
    const supabase = clientOrDefault(client);
    await supabase.from("profiles").upsert(
      { user_id: input.userId, display_name },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  } catch {
    // Sign-in still succeeds if the profile write hits a transient error.
  }
}

async function afterSession(
  session: Session | null,
  user: User | null,
  displayName: string | null | undefined,
  client: SupabaseAuthLike,
): Promise<AuthSuccess> {
  const mapped = requireSession(session, user);
  await ensureProfileRow(
    {
      userId: mapped.user.id,
      displayName: displayNameFromUser(user, displayName),
      email: mapped.user.email,
    },
    client,
  );
  return mapped;
}

export async function signUpWithEmail(
  input: { email: string; password: string; displayName?: string | null },
  client?: SupabaseAuthLike,
): Promise<EmailSignupResult> {
  const supabase = clientOrDefault(client);
  const display_name = resolveDisplayName({
    displayName: input.displayName,
    email: input.email,
  });
  try {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { display_name } },
    });
    throwIfError(error);
    if (data.session) {
      const session = await afterSession(data.session, data.user, display_name, supabase);
      noteOnlineSignIn("email");
      return {
        kind: "session",
        session,
      };
    }
    if (data.user) {
      return { kind: "confirm", message: CONFIRM_EMAIL_MESSAGE };
    }
    throw new AuthRequestError("UNKNOWN", "Something went wrong.", 0);
  } catch (error) {
    throw mapSupabaseAuthError(error);
  }
}

export async function signInWithEmail(
  input: { email: string; password: string },
  client?: SupabaseAuthLike,
): Promise<AuthSuccess> {
  const supabase = clientOrDefault(client);
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    throwIfError(error);
    const session = await afterSession(data.session, data.user, null, supabase);
    noteOnlineSignIn("email");
    return session;
  } catch (error) {
    throw mapSupabaseAuthError(error);
  }
}

export async function signInWithGoogleIdToken(
  idToken: string,
  client?: SupabaseAuthLike,
): Promise<AuthSuccess> {
  const supabase = clientOrDefault(client);
  try {
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
    });
    throwIfError(error);
    const session = await afterSession(data.session, data.user, null, supabase);
    noteOnlineSignIn("google");
    return session;
  } catch (error) {
    throw mapSupabaseAuthError(error);
  }
}

export async function signInWithAppleIdToken(
  input: {
    identityToken: string;
    nonce: string;
    email?: string | null;
    fullName?: AppleFullName | null;
  },
  client?: SupabaseAuthLike,
): Promise<AuthSuccess> {
  const supabase = clientOrDefault(client);
  try {
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: input.identityToken,
      nonce: input.nonce,
    });
    throwIfError(error);
    const session = await afterSession(
      data.session,
      data.user,
      displayNameFromApple(input.fullName) ?? input.email ?? null,
      supabase,
    );
    noteOnlineSignIn("apple");
    return session;
  } catch (error) {
    throw mapSupabaseAuthError(error);
  }
}

export async function requestPasswordReset(
  email: string,
  client?: SupabaseAuthLike,
): Promise<{ message: typeof FORGOT_PASSWORD_SENT_MESSAGE }> {
  const supabase = clientOrDefault(client);
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    throwIfError(error);
    return { message: FORGOT_PASSWORD_SENT_MESSAGE };
  } catch (error) {
    throw mapSupabaseAuthError(error);
  }
}

export async function updatePassword(
  password: string,
  client?: SupabaseAuthLike,
): Promise<{ message: "Password updated." }> {
  const supabase = clientOrDefault(client);
  try {
    const current = await supabase.auth.getSession();
    throwIfError(current.error);
    if (!current.data.session) {
      throw new AuthRequestError(
        "INVALID_OR_EXPIRED_TOKEN",
        "This reset link is invalid or has expired.",
        401,
      );
    }
    const { error } = await supabase.auth.updateUser({ password });
    throwIfError(error);
    return { message: "Password updated." };
  } catch (error) {
    throw mapSupabaseAuthError(error);
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function createRawNonce(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) {
    throw new AuthRequestError("UNKNOWN", "Secure random values are unavailable.", 0);
  }
  cryptoObj.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function sha256Hex(value: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new AuthRequestError("UNKNOWN", "SHA-256 is unavailable.", 0);
  }
  const digest = await cryptoObj.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

export async function createAppleNoncePair(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const rawNonce = createRawNonce();
  const hashedNonce = await sha256Hex(rawNonce);
  return { rawNonce, hashedNonce };
}
