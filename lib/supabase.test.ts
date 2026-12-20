import type { Session } from "@supabase/supabase-js";
import ws from "ws";
import {
  createSupabaseSessionBridge,
  storedSessionFromSupabase,
} from "../utils/supabaseSession";
import { createMemoryStorage } from "../utils/supabaseStorage";
import {
  SUPABASE_CONFIG_ERROR,
  createSupabaseClient,
  getSupabaseClient,
  isSupabaseConfigured,
  readSupabaseConfig,
  resetSupabaseClientForTests,
} from "./supabase";

const realtime = { transport: ws as unknown as typeof WebSocket };

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

function fakeUser(overrides: Partial<Session["user"]> = {}): Session["user"] {
  return {
    id: "user-1",
    email: "player@example.com",
    app_metadata: { provider: "email" },
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  } as Session["user"];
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

async function main(): Promise<void> {
  assertEqual(
    isSupabaseConfigured({}),
    false,
    "missing env is not configured",
  );
  assertEqual(
    isSupabaseConfigured({
      EXPO_PUBLIC_SUPABASE_URL: " https://example.supabase.co ",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: " anon-key ",
    }),
    true,
    "trimmed env is configured",
  );
  assertEqual(readSupabaseConfig({ EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co" }), null, "anon key required");

  const previousUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  resetSupabaseClientForTests();
  let threw = false;
  try {
    getSupabaseClient();
  } catch (error) {
    threw = true;
    assertEqual(
      error instanceof Error ? error.message : "",
      SUPABASE_CONFIG_ERROR,
      "missing env throws a clear error",
    );
  }
  assert(threw, "getSupabaseClient throws when env is missing");

  const mapped = storedSessionFromSupabase(fakeSession());
  assertEqual(mapped?.token, "access-token", "maps access token");
  assertEqual(mapped?.user.email, "player@example.com", "maps email");
  assertEqual(mapped?.user.provider, "email", "maps email provider");
  assertEqual(
    storedSessionFromSupabase(fakeSession({ user: fakeUser({ app_metadata: { provider: "google" } }) }))?.user
      .provider,
    "google",
    "maps google provider",
  );
  assertEqual(
    storedSessionFromSupabase(fakeSession({ user: fakeUser({ is_anonymous: true }) })),
    null,
    "anonymous sessions are rejected",
  );

  const storage = createMemoryStorage();
  const url = "https://example.supabase.co";
  const storageKey = "sb-example-auth-token";
  const persisted = fakeSession({
    access_token: `header.${"j".repeat(2200)}.sig`,
  });
  await storage.setItem(storageKey, JSON.stringify(persisted));

  const client = createSupabaseClient({
    url,
    anonKey: "anon-key",
    storage,
    realtime,
  });
  const restored = await client.auth.getSession();
  assertEqual(restored.data.session?.user.id, "user-1", "persisted session restores");
  assertEqual(restored.data.session?.access_token, persisted.access_token, "persisted access token restores");

  let signedOut = 0;
  const listeners: Array<(event: string, session: Session | null) => void> = [];
  const bridge = createSupabaseSessionBridge({
    async getSession() {
      return { data: { session: persisted }, error: null };
    },
    onAuthStateChange(callback) {
      listeners.push(callback);
      return { data: { subscription: { unsubscribe() {} } } };
    },
    async signOut() {
      signedOut += 1;
      listeners.forEach((listener) => listener("SIGNED_OUT", null));
      return { error: null };
    },
  });

  const hydrated = await bridge.restore();
  assertEqual(hydrated?.user.id, "user-1", "bridge restores a persisted session");
  assertEqual(bridge.getSnapshot()?.token, persisted.access_token, "bridge snapshot holds the token");

  await bridge.signOut();
  assertEqual(signedOut, 1, "bridge signOut calls supabase signOut");
  assertEqual(bridge.getSnapshot(), null, "bridge signOut clears the snapshot");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;
  try {
    await client.auth.signOut();
  } finally {
    globalThis.fetch = originalFetch;
    await client.auth.stopAutoRefresh();
  }
  assertEqual(await storage.getItem(storageKey), null, "client signOut clears persisted session");

  const guestBridge = createSupabaseSessionBridge({
    async getSession() {
      return {
        data: { session: fakeSession({ user: fakeUser({ is_anonymous: true }) }) },
        error: null,
      };
    },
    onAuthStateChange() {
      return { data: { subscription: { unsubscribe() {} } } };
    },
    async signOut() {
      return { error: null };
    },
  });
  assertEqual(await guestBridge.restore(), null, "guest restore yields no session");

  if (previousUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  else process.env.EXPO_PUBLIC_SUPABASE_URL = previousUrl;
  if (previousKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  else process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = previousKey;
  resetSupabaseClientForTests();

  console.log("supabase.test.ts passed");
}

void main();
