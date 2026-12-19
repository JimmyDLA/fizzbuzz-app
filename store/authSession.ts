import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { AuthRequestError, createAuthClient, type AuthClient } from "../utils/authApi";
import { createAuthSessionController, type AuthSessionController } from "../utils/authSession";
import { createKeyValueSessionStorage, memorySessionStorage } from "../utils/sessionStorage";
import { resolveAppServerUrls } from "../utils/appServerUrl";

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

export const authSession: AuthSessionController = createAuthSessionController({
  storage: deviceStorage(),
  client: authClient,
});
