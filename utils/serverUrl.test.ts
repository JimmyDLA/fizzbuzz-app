import {
  INVALID_SERVER_URL_MESSAGE,
  MISSING_SERVER_URL_MESSAGE,
  SERVER_PORT,
  ServerUrlConfigError,
  colyseusEndpointForHost,
  httpBaseFromSocketUrl,
  parseConfiguredServerUrl,
  resolveServerHost,
  resolveServerUrls,
} from "./serverUrl";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${label}: expected ${right}, got ${left}`);
  }
}

function assertThrows(fn: () => unknown, match: string, label: string): void {
  try {
    fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(match)) {
      throw new Error(`${label}: expected error to include ${match}, got ${message}`);
    }
    if (!(error instanceof ServerUrlConfigError)) {
      throw new Error(`${label}: expected ServerUrlConfigError, got ${String(error)}`);
    }
    return;
  }
  throw new Error(`${label}: expected a throw`);
}

const DEV_HOST = {
  hostUri: "192.168.1.20:8081",
  experienceUrl: "exp://10.0.0.2:8081",
  debuggerHost: "10.0.0.8:8081",
  platform: "ios",
};

assertEqual(SERVER_PORT, 2567, "port");

assertEqual(
  resolveServerHost({
    hostUri: "192.168.1.20:8081",
    experienceUrl: "exp://10.0.0.2:8081",
    debuggerHost: "10.0.0.8:8081",
    platform: "ios",
  }),
  "192.168.1.20",
  "manifest host wins",
);

assertEqual(
  resolveServerHost({
    experienceUrl: "exp://10.0.0.2:8081",
    debuggerHost: "10.0.0.8:8081",
    platform: "ios",
  }),
  "10.0.0.2",
  "experience host is next",
);

assertEqual(
  resolveServerHost({
    debuggerHost: "10.0.0.8:8081",
    platform: "ios",
  }),
  "10.0.0.8",
  "debugger host is next",
);

assertEqual(
  resolveServerHost({ platform: "ios" }),
  "localhost",
  "ios fallback",
);

assertEqual(
  resolveServerHost({ platform: "android" }),
  "10.0.2.2",
  "android emulator fallback",
);

assertEqual(
  colyseusEndpointForHost("localhost"),
  "ws://localhost:2567",
  "colyseus endpoint",
);

assertEqual(
  httpBaseFromSocketUrl("ws://localhost:2567"),
  "http://localhost:2567",
  "ws becomes http",
);

assertEqual(
  httpBaseFromSocketUrl("wss://play.example.com:2567"),
  "https://play.example.com:2567",
  "wss becomes https",
);

assertEqual(
  httpBaseFromSocketUrl("https://play.example.com:2567/"),
  "https://play.example.com:2567",
  "https stays and drops a trailing slash",
);

assertEqual(
  httpBaseFromSocketUrl("192.168.1.20:2567"),
  "http://192.168.1.20:2567",
  "bare host gets http",
);

assertDeepEqual(
  parseConfiguredServerUrl("wss://play.example.com"),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "wss domain does not append 2567",
);

assertDeepEqual(
  parseConfiguredServerUrl("https://play.example.com"),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "https domain becomes wss without 2567",
);

assertDeepEqual(
  parseConfiguredServerUrl("wss://play.example.com/"),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "wss trailing slash is stripped",
);

assertDeepEqual(
  parseConfiguredServerUrl("https://play.example.com///"),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "https trailing slashes are stripped",
);

assertDeepEqual(
  parseConfiguredServerUrl("  wss://play.example.com/  "),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "configured url is trimmed",
);

assertDeepEqual(
  parseConfiguredServerUrl("wss://play.example.com:8443"),
  {
    socketUrl: "wss://play.example.com:8443",
    httpUrl: "https://play.example.com:8443",
  },
  "wss keeps an explicit port",
);

assertDeepEqual(
  parseConfiguredServerUrl("https://play.example.com:8443/"),
  {
    socketUrl: "wss://play.example.com:8443",
    httpUrl: "https://play.example.com:8443",
  },
  "https keeps an explicit port",
);

assertDeepEqual(
  parseConfiguredServerUrl("ws://192.168.1.20:2567"),
  {
    socketUrl: "ws://192.168.1.20:2567",
    httpUrl: "http://192.168.1.20:2567",
  },
  "ws keeps the lan port",
);

assertDeepEqual(
  parseConfiguredServerUrl("http://localhost:2567/"),
  { socketUrl: "ws://localhost:2567", httpUrl: "http://localhost:2567" },
  "http becomes ws and drops a trailing slash",
);

assertDeepEqual(
  parseConfiguredServerUrl("ws://localhost"),
  { socketUrl: "ws://localhost", httpUrl: "http://localhost" },
  "ws without a port does not append 2567",
);

assertDeepEqual(
  parseConfiguredServerUrl("http://127.0.0.1:3000"),
  { socketUrl: "ws://127.0.0.1:3000", httpUrl: "http://127.0.0.1:3000" },
  "http keeps a custom port",
);

assertThrows(
  () => parseConfiguredServerUrl("ftp://play.example.com"),
  INVALID_SERVER_URL_MESSAGE,
  "unsupported scheme",
);

assertThrows(
  () => parseConfiguredServerUrl("play.example.com"),
  INVALID_SERVER_URL_MESSAGE,
  "scheme is required",
);

assertDeepEqual(
  resolveServerUrls({
    ...DEV_HOST,
    configuredUrl: "wss://play.example.com",
    isDev: true,
  }),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "configured url wins in dev",
);

assertDeepEqual(
  resolveServerUrls({
    ...DEV_HOST,
    configuredUrl: "https://play.example.com/",
    isDev: false,
  }),
  { socketUrl: "wss://play.example.com", httpUrl: "https://play.example.com" },
  "configured url wins in production",
);

assertDeepEqual(
  resolveServerUrls({
    ...DEV_HOST,
    configuredUrl: "",
    isDev: true,
  }),
  { socketUrl: "ws://192.168.1.20:2567", httpUrl: "http://192.168.1.20:2567" },
  "dev fallback uses lan host and 2567",
);

assertDeepEqual(
  resolveServerUrls({
    platform: "android",
    configuredUrl: null,
    isDev: true,
  }),
  { socketUrl: "ws://10.0.2.2:2567", httpUrl: "http://10.0.2.2:2567" },
  "dev android fallback",
);

assertDeepEqual(
  resolveServerUrls({
    platform: "ios",
    isDev: true,
  }),
  { socketUrl: "ws://localhost:2567", httpUrl: "http://localhost:2567" },
  "dev ios fallback",
);

assertThrows(
  () =>
    resolveServerUrls({
      ...DEV_HOST,
      configuredUrl: undefined,
      isDev: false,
    }),
  MISSING_SERVER_URL_MESSAGE,
  "production without url fails",
);

assertThrows(
  () =>
    resolveServerUrls({
      platform: "ios",
      configuredUrl: "   ",
      isDev: false,
    }),
  MISSING_SERVER_URL_MESSAGE,
  "blank production url fails",
);

assertThrows(
  () =>
    resolveServerUrls({
      platform: "ios",
      configuredUrl: "not a url",
      isDev: false,
    }),
  INVALID_SERVER_URL_MESSAGE,
  "invalid production url fails",
);

console.log("serverUrl.test.ts passed");
