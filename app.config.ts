import type { ConfigContext, ExpoConfig } from "expo/config";
import appJson from "./app.json";

declare function require(id: "fs"): {
  existsSync(file: string): boolean;
  readFileSync(file: string, encoding: "utf8"): string;
};
declare function require(id: "path"): {
  join(...parts: string[]): string;
};
declare function require(id: "./utils/googleAuthRequest.js"): {
  googleUrlSchemes(env: {
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?: string;
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?: string;
  }): string[];
  parseEnvFile(source: string): Record<string, string>;
};
declare const __dirname: string;

const { googleUrlSchemes, parseEnvFile } = require("./utils/googleAuthRequest.js");

function envFromDisk(): Record<string, string> {
  const fs = require("fs");
  const path = require("path");
  const file = path.join(__dirname, ".env");
  if (!fs.existsSync(file)) return {};
  return parseEnvFile(fs.readFileSync(file, "utf8"));
}

/**
 * Process env wins over `.env`, so an EAS secret overrides a local file.
 * A blank value does not count as set.
 */
function readClientId(
  name: "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID" | "EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID",
): string {
  const fromProcess = process.env[name]?.trim();
  if (fromProcess) return fromProcess;
  return envFromDisk()[name]?.trim() ?? "";
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = appJson.expo as ExpoConfig;
  const schemes = googleUrlSchemes({
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: readClientId("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID"),
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: readClientId("EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID"),
  });

  return {
    ...config,
    ...base,
    scheme: ["fizzbuzz", ...schemes],
  };
};
