import { AuthRequestError, type AuthClient, type AuthUser } from "./authApi";
import { createAuthSessionController } from "./authSession";
import {
  AUTH_SESSION_KEY,
  createKeyValueSessionStorage,
  memorySessionStorage,
  type StoredSession,
} from "./sessionStorage";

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

function memoryKv() {
  const map = new Map<string, string>();
  return {
    map,
    store: {
      async getItem(key: string) {
        return map.has(key) ? map.get(key)! : null;
      },
      async setItem(key: string, value: string) {
        map.set(key, value);
      },
      async deleteItem(key: string) {
        map.delete(key);
      },
    },
  };
}

const user: AuthUser = { id: "user-1", email: "player@example.com", provider: "email" };
const session: StoredSession = { token: "token-1", user };

function fakeClient(overrides: Partial<AuthClient> = {}): AuthClient & { logouts: string[] } {
  const logouts: string[] = [];
  return {
    logouts,
    signup: async () => session,
    login: async () => session,
    google: async () => session,
    apple: async () => session,
    forgotPassword: async () => ({ message: "Check your email for a reset link." }),
    resetPassword: async () => ({ message: "Password updated." }),
    me: async () => user,
    logout: async (token: string) => {
      logouts.push(token);
    },
    ...overrides,
  };
}

async function main(): Promise<void> {
  const kv = memoryKv();
  const storage = createKeyValueSessionStorage(kv.store);
  assertEqual(await storage.get(), null, "empty storage");
  await storage.set(session);
  assertEqual(kv.map.get(AUTH_SESSION_KEY)?.includes("token-1"), true, "writes the session key");
  assertDeepEqual(await storage.get(), session, "round trip");
  await storage.clear();
  assertEqual(kv.map.has(AUTH_SESSION_KEY), false, "clear deletes the key");

  kv.map.set(AUTH_SESSION_KEY, "{not json");
  assertEqual(await storage.get(), null, "corrupt json is dropped");
  assertEqual(kv.map.has(AUTH_SESSION_KEY), false, "corrupt json is deleted");

  kv.map.set(AUTH_SESSION_KEY, JSON.stringify({ token: "", user }));
  assertEqual(await storage.get(), null, "blank token is dropped");

  const appleUser: AuthUser = { id: "apple-1", email: null, provider: "apple" };
  await storage.set({ token: "apple-token", user: appleUser });
  assertEqual((await storage.get())?.user.email, null, "null email persists");

  const memory = memorySessionStorage();
  await memory.set(session);
  assertDeepEqual(memory.snapshot(), session, "memory snapshot");
  await memory.clear();
  assertEqual(memory.snapshot(), null, "memory clear");

  const validKv = memoryKv();
  const validStorage = createKeyValueSessionStorage(validKv.store);
  await validStorage.set(session);
  const valid = createAuthSessionController({
    storage: validStorage,
    client: fakeClient(),
  });
  const hydrated = await valid.hydrate();
  assertEqual(hydrated?.token, "token-1", "hydrate keeps a valid token");
  assertEqual(valid.getSnapshot()?.user.email, user.email, "snapshot updates");

  const revokedKv = memoryKv();
  const revokedStorage = createKeyValueSessionStorage(revokedKv.store);
  await revokedStorage.set(session);
  const revoked = createAuthSessionController({
    storage: revokedStorage,
    client: fakeClient({
      me: async () => {
        throw new AuthRequestError("UNAUTHORIZED", "Unauthorized.", 401);
      },
    }),
  });
  assertEqual(await revoked.hydrate(), null, "401 clears the session");
  assertEqual(revokedKv.map.has(AUTH_SESSION_KEY), false, "401 deletes stored token");

  const offlineKv = memoryKv();
  const offlineStorage = createKeyValueSessionStorage(offlineKv.store);
  await offlineStorage.set(session);
  const offline = createAuthSessionController({
    storage: offlineStorage,
    client: fakeClient({
      me: async () => {
        throw new AuthRequestError("NETWORK", "offline", 0);
      },
    }),
  });
  assertEqual((await offline.hydrate())?.token, "token-1", "offline keeps the stored session");

  const fresh = memorySessionStorage();
  const client = fakeClient();
  const controller = createAuthSessionController({ storage: fresh, client });
  let notices = 0;
  controller.subscribe(() => {
    notices += 1;
  });
  await controller.adopt({ token: "next", user: { ...user, provider: "google" } });
  assertEqual(controller.getSnapshot()?.user.provider, "google", "adopt stores the provider");
  assertEqual(notices, 1, "adopt notifies");

  const nextRoute = await controller.signOut();
  assertEqual(nextRoute, "/single", "sign out returns to sign-in");
  assertDeepEqual(client.logouts, ["next"], "sign out calls logout with the token");
  assertEqual(controller.getSnapshot(), null, "sign out clears the snapshot");
  assertEqual(await fresh.get(), null, "sign out clears storage");

  const stuck = createAuthSessionController({
    storage: memorySessionStorage(),
    client: fakeClient({
      logout: async () => {
        throw new AuthRequestError("NETWORK", "offline", 0);
      },
    }),
  });
  await stuck.adopt(session);
  assertEqual(await stuck.signOut(), "/single", "offline sign out still leaves");
  assertEqual(stuck.getSnapshot(), null, "offline sign out still clears");

  console.log("sessionStorage.test.ts passed");
}

void main();
