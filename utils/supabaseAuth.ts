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

type ExpoCryptoModule = {
  digestStringAsync(algorithm: string, data: string): Promise<string>;
  getRandomBytes(byteCount: number): Uint8Array;
  CryptoDigestAlgorithm: { SHA256: string };
};

declare function require(moduleName: "expo-crypto"): ExpoCryptoModule;

let expoCryptoModule: ExpoCryptoModule | null | undefined;

/**
 * Hermes does not ship WebCrypto. `expo-crypto` is the runtime hasher, but
 * Node unit tests cannot load the native module, so a failed require is cached
 * and callers fall back without pulling `node:*` into the Metro bundle.
 */
function loadExpoCrypto(): ExpoCryptoModule | null {
  if (expoCryptoModule !== undefined) return expoCryptoModule;
  try {
    const required = require("expo-crypto") as ExpoCryptoModule & { default?: ExpoCryptoModule };
    const loaded = typeof required.digestStringAsync === "function" ? required : required.default;
    expoCryptoModule =
      typeof loaded?.digestStringAsync === "function" &&
      typeof loaded?.getRandomBytes === "function" &&
      loaded.CryptoDigestAlgorithm
        ? loaded
        : null;
  } catch {
    expoCryptoModule = null;
  }
  return expoCryptoModule;
}

function randomNonceBytes(byteLength: number): Uint8Array {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.getRandomValues) {
    const bytes = new Uint8Array(byteLength);
    cryptoObj.getRandomValues(bytes);
    return bytes;
  }
  const expoCrypto = loadExpoCrypto();
  if (expoCrypto) {
    try {
      return expoCrypto.getRandomBytes(byteLength);
    } catch {
      // Native getRandomBytes can be unavailable in some debug hosts.
    }
  }
  throw new AuthRequestError("UNKNOWN", "Secure random values are unavailable.", 0);
}

function rotr(bits: number, value: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/** SHA-256 used when neither expo-crypto nor `crypto.subtle` is available (Hermes / Node tests). */
function sha256Bytes(message: Uint8Array): Uint8Array {
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  let paddedLen = message.length + 1;
  while (paddedLen % 64 !== 56) paddedLen += 1;
  paddedLen += 8;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bitLen = message.length * 8;
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function createRawNonce(byteLength = 32): string {
  return bytesToHex(randomNonceBytes(byteLength));
}

export async function sha256Hex(value: string): Promise<string> {
  const expoCrypto = loadExpoCrypto();
  if (expoCrypto) {
    try {
      return await expoCrypto.digestStringAsync(expoCrypto.CryptoDigestAlgorithm.SHA256, value);
    } catch {
      // Node tests and hosts without the native digest fall through.
    }
  }
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle) {
    const digest = await cryptoObj.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return bytesToHex(new Uint8Array(digest));
  }
  return bytesToHex(sha256Bytes(new TextEncoder().encode(value)));
}

export async function createAppleNoncePair(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const rawNonce = createRawNonce();
  const hashedNonce = await sha256Hex(rawNonce);
  return { rawNonce, hashedNonce };
}
