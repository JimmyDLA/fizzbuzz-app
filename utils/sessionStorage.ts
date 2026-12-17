import type { AuthUser } from "./authApi";

export const AUTH_SESSION_KEY = "fizzbuzz.auth.session";

export type StoredSession = {
  token: string;
  user: AuthUser;
};

export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
};

export type SessionStorage = {
  get(): Promise<StoredSession | null>;
  set(session: StoredSession): Promise<void>;
  clear(): Promise<void>;
};

function isStoredSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== "object") return false;
  const record = value as { token?: unknown; user?: unknown };
  if (typeof record.token !== "string" || !record.token) return false;
  if (!record.user || typeof record.user !== "object") return false;
  const user = record.user as { id?: unknown; email?: unknown; provider?: unknown };
  if (typeof user.id !== "string" || !user.id) return false;
  if (user.provider !== "email" && user.provider !== "google" && user.provider !== "apple") {
    return false;
  }
  if (user.email !== null && typeof user.email !== "string") return false;
  return true;
}

export function createKeyValueSessionStorage(
  store: KeyValueStore,
  key: string = AUTH_SESSION_KEY,
): SessionStorage {
  return {
    async get() {
      const raw = await store.getItem(key);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (!isStoredSession(parsed)) {
          await store.deleteItem(key);
          return null;
        }
        return parsed;
      } catch {
        await store.deleteItem(key);
        return null;
      }
    },
    async set(session) {
      await store.setItem(key, JSON.stringify(session));
    },
    async clear() {
      await store.deleteItem(key);
    },
  };
}

export function memorySessionStorage(): SessionStorage & { snapshot(): StoredSession | null } {
  let current: StoredSession | null = null;
  return {
    snapshot: () => current,
    async get() {
      return current;
    },
    async set(session) {
      current = session;
    },
    async clear() {
      current = null;
    },
  };
}
