/**
 * Maps a persisted Supabase session onto the Single Player auth snapshot.
 * Anonymous / guest sessions are rejected so Single Player always requires
 * a real signed-in account.
 */

import type { Session, User } from "@supabase/supabase-js";
import type { AuthProvider, AuthUser } from "./authApi";
import type { StoredSession } from "./sessionStorage";

export type SupabaseAuthLike = {
  getSession(): Promise<{ data: { session: Session | null }; error: unknown }>;
  onAuthStateChange(
    callback: (event: string, session: Session | null) => void,
  ): { data: { subscription: { unsubscribe(): void } } };
  signOut(): Promise<{ error: unknown }>;
};

export function isAnonymousUser(user: User | null | undefined): boolean {
  return Boolean(user?.is_anonymous);
}

function providerFromUser(user: User): AuthProvider {
  const metadataProvider = user.app_metadata?.provider;
  if (metadataProvider === "google" || metadataProvider === "apple") {
    return metadataProvider;
  }
  const identityProvider = user.identities?.[0]?.provider;
  if (identityProvider === "google" || identityProvider === "apple") {
    return identityProvider;
  }
  return "email";
}

export function storedSessionFromSupabase(session: Session | null | undefined): StoredSession | null {
  if (!session?.access_token || !session.user?.id) return null;
  if (isAnonymousUser(session.user)) return null;
  const user: AuthUser = {
    id: session.user.id,
    email: session.user.email ?? null,
    provider: providerFromUser(session.user),
  };
  return { token: session.access_token, user };
}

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

export type SupabaseSessionBridge = {
  getSnapshot(): StoredSession | null;
  subscribe(listener: () => void): () => void;
  restore(): Promise<StoredSession | null>;
  signOut(): Promise<void>;
};

export function createSupabaseSessionBridge(auth: SupabaseAuthLike): SupabaseSessionBridge {
  let snapshot: StoredSession | null = null;
  let listening = false;
  const listeners = new Set<() => void>();

  const emit = (next: StoredSession | null) => {
    if (sameSession(snapshot, next)) return;
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  const applySession = async (session: Session | null) => {
    if (session && isAnonymousUser(session.user)) {
      try {
        await auth.signOut();
      } catch {
        // Guest sessions are discarded even if the network sign-out fails.
      }
      emit(null);
      return null;
    }
    const mapped = storedSessionFromSupabase(session);
    emit(mapped);
    return mapped;
  };

  const start = () => {
    if (listening) return;
    listening = true;
    auth.onAuthStateChange((_event, session) => {
      void applySession(session);
    });
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async restore() {
      start();
      const { data } = await auth.getSession();
      return applySession(data.session);
    },
    async signOut() {
      try {
        await auth.signOut();
      } catch {
        // Local sign-out still finishes so a dropped network doesn't trap the player.
      }
      emit(null);
    },
  };
}
