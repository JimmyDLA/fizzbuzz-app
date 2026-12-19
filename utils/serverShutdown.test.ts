import {
  SERVER_SHUTTING_DOWN,
  SERVER_SHUTTING_DOWN_MESSAGE,
  readServerShuttingDown,
  serverShuttingDownNotice,
} from "./serverShutdown";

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

assertEqual(SERVER_SHUTTING_DOWN, "server_shutting_down", "message name");

assertDeepEqual(
  readServerShuttingDown(undefined),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "missing payload uses the default notice",
);

assertDeepEqual(
  readServerShuttingDown(null),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "null payload uses the default notice",
);

assertDeepEqual(
  readServerShuttingDown({}),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "empty object uses the default notice",
);

assertDeepEqual(
  readServerShuttingDown({ message: "   " }),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "blank message uses the default notice",
);

assertDeepEqual(
  readServerShuttingDown({
    message: "Server is restarting for an update. Please reconnect in a moment.",
    graceMs: 5000,
  }),
  {
    message: "Server is restarting for an update. Please reconnect in a moment.",
    graceMs: 5000,
  },
  "server copy and grace window are kept",
);

assertDeepEqual(
  readServerShuttingDown({ message: "  Back in a minute.  ", graceMs: 0 }),
  { message: "Back in a minute.", graceMs: 0 },
  "custom message is trimmed and zero grace is kept",
);

assertDeepEqual(
  readServerShuttingDown({ message: 12, graceMs: "soon" }),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "wrong types fall back",
);

assertDeepEqual(
  readServerShuttingDown({ graceMs: -1 }),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "negative grace is ignored",
);

assertDeepEqual(
  readServerShuttingDown({ graceMs: Number.NaN }),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: null },
  "NaN grace is ignored",
);

assertDeepEqual(
  serverShuttingDownNotice({ graceMs: 2500 }),
  { message: SERVER_SHUTTING_DOWN_MESSAGE, graceMs: 2500 },
  "handler returns the player notice",
);

console.log("serverShutdown.test.ts passed");
