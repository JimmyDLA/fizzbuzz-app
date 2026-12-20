import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import { AuthRequestError, createAuthClient, type AuthClient } from "../utils/authApi";
import { createAuthSessionController, type AuthSessionController } from "../utils/authSession";
import { createKeyValueSessionStorage, memorySessionStorage } from "../utils/sessionStorage";
import { resolveAppServerUrls } from "../utils/appServerUrl";
import { createSupabaseSessionBridge, type SupabaseSessionBridge } from "../utils/supabaseSession";

function missingServerAuthClient(message: string): AuthClient {
  const fail = async (): Promise<never> => {
    throw new AuthRequestError("NETWORK", message, 0);
  };
  return {
    signup: fail,
    login: fail,
    google: fail,
    apple: fail,
    forgotPassword: fail,
    resetPassword: fail,
    me: fail,
    logout: fail,
  };
}

function createConfiguredAuthClient(): AuthClient {
  try {
    return createAuthClient({ baseUrl: resolveAppServerUrls().httpUrl });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "This build has no server URL. Set EXPO_PUBLIC_SERVER_URL and rebuild.";
    return missingServerAuthClient(message);
  }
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

export const authClient = createConfiguredAuthClient();

const localSession: AuthSessionController = createAuthSessionController({
  storage: deviceStorage(),
  client: authClient,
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
      const restored = await supabaseBridge.restore();
      if (restored) return restored;
    }
    return localSession.hydrate();
  },
  async adopt(session) {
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
