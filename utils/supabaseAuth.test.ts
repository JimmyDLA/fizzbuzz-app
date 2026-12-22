import type { Session, User } from "@supabase/supabase-js";
import { AuthRequestError } from "./authApi";
import {
  CONFIRM_EMAIL_MESSAGE,
  DEFAULT_DISPLAY_NAME,
  EMAIL_NOT_CONFIRMED_MESSAGE,
  FORGOT_PASSWORD_SENT_MESSAGE,
  createAppleNoncePair,
  displayNameFromApple,
  ensureProfileRow,
  mapSupabaseAuthError,
  requestPasswordReset,
  resolveDisplayName,
  sha256Hex,
  signInWithAppleIdToken,
  signInWithEmail,
  signInWithGoogleIdToken,
  signUpWithEmail,
  updatePassword,
  type ProfileUpsert,
  type SupabaseAuthLike,
} from "./supabaseAuth";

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

function fakeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    email: "player@example.com",
    app_metadata: { provider: "email" },
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  } as User;
}

function fakeSession(overrides: Partial<Session> = {}): Session {
  return {
    access_token: "access-token",
    refresh_token: "refresh-token",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user: fakeUser(),
    ...overrides,
  };
}

type Call = { method: string; args: unknown };

function mockClient(options: {
  signUp?: SupabaseAuthLike["auth"]["signUp"];
  signInWithPassword?: SupabaseAuthLike["auth"]["signInWithPassword"];
  signInWithIdToken?: SupabaseAuthLike["auth"]["signInWithIdToken"];
  resetPasswordForEmail?: SupabaseAuthLike["auth"]["resetPasswordForEmail"];
  updateUser?: SupabaseAuthLike["auth"]["updateUser"];
  getSession?: SupabaseAuthLike["auth"]["getSession"];
  upsertError?: unknown;
  upsertThrows?: boolean;
}): SupabaseAuthLike & { calls: Call[]; upserts: ProfileUpsert[] } {
  const calls: Call[] = [];
  const upserts: ProfileUpsert[] = [];
  return {
    calls,
    upserts,
    auth: {
      async signUp(credentials) {
        calls.push({ method: "signUp", args: credentials });
        if (options.signUp) return options.signUp(credentials);
        return { data: { user: fakeUser(), session: fakeSession() }, error: null };
      },
      async signInWithPassword(credentials) {
        calls.push({ method: "signInWithPassword", args: credentials });
        if (options.signInWithPassword) return options.signInWithPassword(credentials);
        return { data: { user: fakeUser(), session: fakeSession() }, error: null };
      },
      async signInWithIdToken(credentials) {
        calls.push({ method: "signInWithIdToken", args: credentials });
        if (options.signInWithIdToken) return options.signInWithIdToken(credentials);
        const provider = credentials.provider;
        return {
          data: {
            user: fakeUser({ app_metadata: { provider } }),
            session: fakeSession({
              user: fakeUser({ app_metadata: { provider } }),
            }),
          },
          error: null,
        };
      },
      async resetPasswordForEmail(email, resetOptions) {
        calls.push({ method: "resetPasswordForEmail", args: { email, resetOptions } });
        if (options.resetPasswordForEmail) return options.resetPasswordForEmail(email, resetOptions);
        return { data: {}, error: null };
      },
      async updateUser(attributes) {
        calls.push({ method: "updateUser", args: attributes });
        if (options.updateUser) return options.updateUser(attributes);
        return { data: { user: fakeUser() }, error: null };
      },
      async getSession() {
        calls.push({ method: "getSession", args: null });
        if (options.getSession) return options.getSession();
        return { data: { session: fakeSession() }, error: null };
      },
    },
    from(table) {
      assertEqual(table, "profiles", "profile table");
      return {
        async upsert(values, upsertOptions) {
          calls.push({ method: "upsert", args: { values, upsertOptions } });
          upserts.push(values);
          if (options.upsertThrows) throw new Error("offline");
          return { error: options.upsertError ?? null };
        },
      };
    },
  };
}

async function expectAuthError(
  run: () => Promise<unknown>,
  code: string,
  label: string,
): Promise<AuthRequestError> {
  try {
    await run();
  } catch (error) {
    if (!(error instanceof AuthRequestError)) throw new Error(`${label}: not an AuthRequestError`);
    assertEqual(error.code, code, `${label} code`);
    return error;
  }
  throw new Error(`${label}: expected an error`);
}

async function main(): Promise<void> {
  assertEqual(resolveDisplayName({ displayName: "  Ada  " }), "Ada", "explicit display name");
  assertEqual(resolveDisplayName({ email: "Player@Example.com" }), "Player", "email prefix");
  assertEqual(resolveDisplayName({}), DEFAULT_DISPLAY_NAME, "fallback player name");
  assertEqual(resolveDisplayName({ displayName: "x".repeat(40) }).length, 32, "display name max 32");
  assertEqual(displayNameFromApple({ givenName: "Ada", familyName: "Lovelace" }), "Ada Lovelace", "apple name");
  assertEqual(displayNameFromApple({ givenName: null, familyName: null }), null, "empty apple name");

  const credentials = mapSupabaseAuthError({
    message: "Invalid login credentials",
    status: 400,
    code: "invalid_credentials",
  });
  assertEqual(credentials.code, "INVALID_CREDENTIALS", "maps invalid credentials");
  assertEqual(credentials.message, "Email or password is incorrect.", "credentials copy");

  const exists = mapSupabaseAuthError({ message: "User already registered", status: 422 });
  assertEqual(exists.code, "EMAIL_EXISTS", "maps existing email");

  const unconfirmed = mapSupabaseAuthError({
    message: "Email not confirmed",
    code: "email_not_confirmed",
    status: 400,
  });
  assertEqual(unconfirmed.code, "EMAIL_NOT_CONFIRMED", "maps unconfirmed email");
  assertEqual(unconfirmed.message, EMAIL_NOT_CONFIRMED_MESSAGE, "unconfirmed copy");

  const network = mapSupabaseAuthError(new TypeError("Network request failed"));
  assertEqual(network.code, "NETWORK", "maps network failure");

  const signupClient = mockClient({});
  const signedUp = await signUpWithEmail(
    { email: "player@example.com", password: "long-enough" },
    signupClient,
  );
  assertEqual(signedUp.kind, "session", "signup with a session");
  if (signedUp.kind === "session") {
    assertEqual(signedUp.session.user.id, "user-1", "signup user id");
    assertEqual(signedUp.session.token, "access-token", "signup access token");
  }
  assertDeepEqual(
    signupClient.calls[0],
    {
      method: "signUp",
      args: {
        email: "player@example.com",
        password: "long-enough",
        options: { data: { display_name: "player" } },
      },
    },
    "signup payload",
  );
  assertDeepEqual(
    signupClient.upserts[0],
    { user_id: "user-1", display_name: "player" },
    "signup upserts a profile",
  );

  const confirmClient = mockClient({
    signUp: async () => ({
      data: { user: fakeUser(), session: null },
      error: null,
    }),
  });
  const pending = await signUpWithEmail(
    { email: "player@example.com", password: "long-enough" },
    confirmClient,
  );
  assertEqual(pending.kind, "confirm", "signup can require confirmation");
  if (pending.kind === "confirm") {
    assertEqual(pending.message, CONFIRM_EMAIL_MESSAGE, "confirmation copy");
  }
  assertEqual(confirmClient.upserts.length, 0, "no profile upsert before a session");

  const takenClient = mockClient({
    signUp: async () => ({
      data: { user: null, session: null },
      error: { message: "User already registered", status: 422 },
    }),
  });
  await expectAuthError(
    () => signUpWithEmail({ email: "player@example.com", password: "long-enough" }, takenClient),
    "EMAIL_EXISTS",
    "signup email exists",
  );

  const loginClient = mockClient({});
  const loggedIn = await signInWithEmail(
    { email: "player@example.com", password: "long-enough" },
    loginClient,
  );
  assertEqual(loggedIn.user.email, "player@example.com", "login email");
  assertDeepEqual(
    loginClient.calls[0],
    {
      method: "signInWithPassword",
      args: { email: "player@example.com", password: "long-enough" },
    },
    "login payload",
  );
  assertEqual(loginClient.upserts.length, 1, "login upserts a profile");

  const badLogin = mockClient({
    signInWithPassword: async () => ({
      data: { user: null, session: null },
      error: { message: "Invalid login credentials", status: 400, code: "invalid_credentials" },
    }),
  });
  const loginError = await expectAuthError(
    () => signInWithEmail({ email: "player@example.com", password: "nope" }, badLogin),
    "INVALID_CREDENTIALS",
    "bad login",
  );
  assertEqual(loginError.message, "Email or password is incorrect.", "bad login copy");

  const googleClient = mockClient({});
  const google = await signInWithGoogleIdToken("google-id-token", googleClient);
  assertEqual(google.user.provider, "google", "google provider");
  assertDeepEqual(
    googleClient.calls[0],
    {
      method: "signInWithIdToken",
      args: { provider: "google", token: "google-id-token" },
    },
    "google id token wiring",
  );

  const appleClient = mockClient({});
  const apple = await signInWithAppleIdToken(
    {
      identityToken: "apple-id-token",
      nonce: "raw-nonce",
      fullName: { givenName: "Ada", familyName: "Lovelace" },
    },
    appleClient,
  );
  assertEqual(apple.user.provider, "apple", "apple provider");
  assertDeepEqual(
    appleClient.calls[0],
    {
      method: "signInWithIdToken",
      args: { provider: "apple", token: "apple-id-token", nonce: "raw-nonce" },
    },
    "apple id token wiring",
  );
  assertEqual(appleClient.upserts[0]?.display_name, "Ada Lovelace", "apple profile uses full name");

  const forgotClient = mockClient({});
  const forgot = await requestPasswordReset("player@example.com", forgotClient);
  assertEqual(forgot.message, FORGOT_PASSWORD_SENT_MESSAGE, "forgot confirmation");
  assertEqual(forgotClient.calls[0]?.method, "resetPasswordForEmail", "forgot calls supabase");
  assertDeepEqual(
    forgotClient.calls[0]?.args,
    { email: "player@example.com", resetOptions: undefined },
    "forgot email payload",
  );

  const forgotFail = mockClient({
    resetPasswordForEmail: async () => ({
      data: {},
      error: { message: "Unable to validate email address: invalid format", status: 400 },
    }),
  });
  await expectAuthError(
    () => requestPasswordReset("nope", forgotFail),
    "INVALID_EMAIL",
    "forgot invalid email",
  );

  const profileClient = mockClient({ upsertThrows: true });
  await ensureProfileRow({ userId: "user-1", email: "player@example.com" }, profileClient);
  assertEqual(profileClient.upserts.length, 1, "profile upsert is attempted");

  const existing = mockClient({});
  await ensureProfileRow(
    { userId: "user-1", displayName: "Host", email: "player@example.com" },
    existing,
  );
  assertDeepEqual(
    existing.calls.find((call) => call.method === "upsert")?.args,
    {
      values: { user_id: "user-1", display_name: "Host" },
      upsertOptions: { onConflict: "user_id", ignoreDuplicates: true },
    },
    "profile upsert ignores duplicates",
  );

  const resetClient = mockClient({});
  const updated = await updatePassword("new-password", resetClient);
  assertEqual(updated.message, "Password updated.", "password updated");

  const noSession = mockClient({
    getSession: async () => ({ data: { session: null }, error: null }),
  });
  await expectAuthError(
    () => updatePassword("new-password", noSession),
    "INVALID_OR_EXPIRED_TOKEN",
    "reset without a session",
  );

  const hashed = await sha256Hex("nonce-value");
  assertEqual(hashed.length, 64, "sha256 hex length");
  const pair = await createAppleNoncePair();
  assertEqual(pair.hashedNonce, await sha256Hex(pair.rawNonce), "apple hashed nonce matches raw nonce");
  assertEqual(pair.rawNonce === pair.hashedNonce, false, "apple sends the raw nonce to supabase");

  const originalCrypto = globalThis.crypto;
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: {
      getRandomValues: originalCrypto.getRandomValues.bind(originalCrypto),
    },
  });
  try {
    assertEqual(globalThis.crypto.subtle, undefined, "subtle is absent for the Hermes case");
    assertEqual(
      await sha256Hex("abc"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      "sha256 without subtle matches the known digest",
    );
    const hermesPair = await createAppleNoncePair();
    assertEqual(/^[0-9a-f]+$/.test(hermesPair.rawNonce), true, "raw nonce is hex");
    assertEqual(hermesPair.rawNonce.length, 64, "raw nonce is 32 bytes of hex");
    assertEqual(hermesPair.hashedNonce.length, 64, "hashed nonce is 64 hex chars");
    assertEqual(/^[0-9a-f]{64}$/.test(hermesPair.hashedNonce), true, "hashed nonce is sha256 hex");
    assertEqual(
      hermesPair.hashedNonce,
      await sha256Hex(hermesPair.rawNonce),
      "hashed nonce matches the raw nonce without subtle",
    );
    assertEqual(hermesPair.rawNonce === hermesPair.hashedNonce, false, "raw and hashed nonces differ");
  } finally {
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: originalCrypto,
    });
  }

  console.log("supabaseAuth.test.ts passed");
}

void main();
