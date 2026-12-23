import Constants from "expo-constants";
import { Platform } from "react-native";
import { resolveServerUrls, type ServerUrls } from "./serverUrl";

function isDevBuild(): boolean {
  return typeof __DEV__ !== "undefined" && __DEV__;
}

/**
 * Colyseus and auth URLs for this running app.
 * Reads `EXPO_PUBLIC_SERVER_URL` with a static property access so Expo can
 * inline it at build time.
 */
export function resolveAppServerUrls(): ServerUrls {
  return resolveServerUrls({
    configuredUrl: process.env.EXPO_PUBLIC_SERVER_URL,
    isDev: isDevBuild(),
    hostUri: Constants.expoConfig?.hostUri,
    experienceUrl: Constants.experienceUrl,
    debuggerHost: (Constants as { debuggerHost?: string }).debuggerHost,
    platform: Platform.OS,
  });
}

/** HTTP origin for REST calls such as display-name validation. Null when the URL cannot be resolved. */
export function getServerHttpUrl(): string | null {
  try {
    return resolveAppServerUrls().httpUrl;
  } catch {
    return null;
  }
}
