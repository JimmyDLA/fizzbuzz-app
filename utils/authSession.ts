import { AuthRequestError, type AuthClient, type AuthUser } from "./authApi";
import type { SessionStorage, StoredSession } from "./sessionStorage";

export type AuthSessionController = {
  getSnapshot(): StoredSession | null;
  subscribe(listener: () => void): () => void;
  hydrate(): Promise<StoredSession | null>;
  adopt(session: StoredSession): Promise<StoredSession>;
  signOut(): Promise<"/single">;
};

function sameSession(left: StoredSession | null, right: StoredSession | null): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    left.token === right.token &&
    left.user.id === right.user.id &&
    left.user.email === right.user.email &&
    left.user.provider === right.user.provider
  );
}

export function createAuthSessionController(deps: {
  storage: SessionStorage;
  client: AuthClient;
}): AuthSessionController {
  let snapshot: StoredSession | null = null;
  let hydratePromise: Promise<StoredSession | null> | null = null;
  const listeners = new Set<() => void>();

  const emit = (next: StoredSession | null) => {
    if (sameSession(snapshot, next)) return;
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hydrate() {
      if (hydratePromise) return hydratePromise;
      hydratePromise = (async () => {
        const stored = await deps.storage.get();
        if (!stored) {
          emit(null);
          return null;
        }
        try {
          const user: AuthUser = await deps.client.me(stored.token);
          const next = { token: stored.token, user };
          await deps.storage.set(next);
          emit(next);
          return next;
        } catch (error) {
          if (error instanceof AuthRequestError && error.code === "UNAUTHORIZED") {
            await deps.storage.clear();
            emit(null);
            return null;
          }
          emit(stored);
          return stored;
        }
      })().finally(() => {
        hydratePromise = null;
      });
      return hydratePromise;
    },
    async adopt(session) {
      await deps.storage.set(session);
      emit(session);
      return session;
    },
    async signOut() {
      const current = snapshot ?? (await deps.storage.get());
      if (current?.token) {
        try {
          await deps.client.logout(current.token);
        } catch {
          // Local sign-out still finishes so a dropped network doesn't trap the player.
        }
      }
      await deps.storage.clear();
      emit(null);
      return "/single";
    },
  };
}
