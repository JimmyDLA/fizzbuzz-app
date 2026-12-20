import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import { AuthRequestError, type AuthClient } from "../utils/authApi";
import { createAuthSessionController, type AuthSessionController } from "../utils/authSession";
import { createKeyValueSessionStorage, memorySessionStorage } from "../utils/sessionStorage";
import { createSupabaseSessionBridge, type SupabaseSessionBridge } from "../utils/supabaseSession";

function removedServerAuthClient(): AuthClient {
  const fail = async (): Promise<never> => {
    throw new AuthRequestError(
      "NETWORK",
      "Single Player sign-in uses Supabase Auth.",
      0,
    );
  };
  return {
    signup: fail,
    login: fail,
    google: fail,
    apple: fail,
    forgotPassword: fail,
    resetPassword: fail,
    me: fail,
    logout: async () => {},
  };
}

function deviceStorage() {
  if (Platform.OS === "web") {
    const local = globalThis.localStorage;
    if (!local) return memorySessionStorage();
    return createKeyValueSessionStorage({
      async getItem(key) {
        return local.getItem(key);
      },
      async setItem(key, value) {
        local.setItem(key, value);
      },
      async deleteItem(key) {
        local.removeItem(key);
      },
    });
  }
  return createKeyValueSessionStorage({
    getItem: (key) => SecureStore.getItemAsync(key),
    setItem: (key, value) => SecureStore.setItemAsync(key, value),
    deleteItem: (key) => SecureStore.deleteItemAsync(key),
  });
}

const localSession: AuthSessionController = createAuthSessionController({
  storage: deviceStorage(),
  client: removedServerAuthClient(),
});

function createConfiguredSupabaseBridge(): SupabaseSessionBridge | null {
  if (!isSupabaseConfigured()) return null;
  try {
    return createSupabaseSessionBridge(getSupabaseClient().auth);
  } catch {
    return null;
  }
}

const supabaseBridge = createConfiguredSupabaseBridge();

export const authSession: AuthSessionController = {
  getSnapshot() {
    return supabaseBridge?.getSnapshot() ?? localSession.getSnapshot();
  },
  subscribe(listener) {
    const unsubscribeLocal = localSession.subscribe(listener);
    const unsubscribeSupabase = supabaseBridge?.subscribe(listener);
    return () => {
      unsubscribeLocal();
      unsubscribeSupabase?.();
    };
  },
  async hydrate() {
    if (supabaseBridge) {
      return supabaseBridge.restore();
    }
    return localSession.hydrate();
  },
  async adopt(session) {
    if (supabaseBridge) {
      const restored = await supabaseBridge.restore();
      if (restored) return restored;
    }
    return localSession.adopt(session);
  },
  async signOut() {
    if (supabaseBridge) {
      await supabaseBridge.signOut();
    }
    return localSession.signOut();
  },
};

export function startSupabaseAutoRefresh(): () => void {
  if (!isSupabaseConfigured()) return () => {};
  try {
    const client = getSupabaseClient();
    void client.auth.startAutoRefresh();
    return () => {
      void client.auth.stopAutoRefresh();
    };
  } catch {
    return () => {};
  }
}
