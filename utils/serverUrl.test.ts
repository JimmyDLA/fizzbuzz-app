import {
  SERVER_PORT,
  colyseusEndpointForHost,
  httpBaseFromSocketUrl,
  resolveServerHost,
} from "./serverUrl";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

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

console.log("serverUrl.test.ts passed");
