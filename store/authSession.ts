import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { createAuthClient } from "../utils/authApi";
import { createAuthSessionController, type AuthSessionController } from "../utils/authSession";
import { createKeyValueSessionStorage, memorySessionStorage } from "../utils/sessionStorage";
import { colyseusEndpointForHost, httpBaseFromSocketUrl, resolveServerHost } from "../utils/serverUrl";

function httpBaseUrl(): string {
  const host = resolveServerHost({
    hostUri: Constants.expoConfig?.hostUri,
    experienceUrl: Constants.experienceUrl,
    debuggerHost: (Constants as { debuggerHost?: string }).debuggerHost,
    platform: Platform.OS,
  });
  return httpBaseFromSocketUrl(colyseusEndpointForHost(host));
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

export const authClient = createAuthClient({ baseUrl: httpBaseUrl() });

export const authSession: AuthSessionController = createAuthSessionController({
  storage: deviceStorage(),
  client: authClient,
});
