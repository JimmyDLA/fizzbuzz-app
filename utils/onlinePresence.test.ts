import {
  ONLINE_HUB_PRESENCE_CHANNEL,
  checkOnlineHubConnection,
  friendRowAccessibilityLabel,
  isListedOnline,
  mergePresenceStatus,
  normalizePresenceStatus,
  parsePresencePayload,
  presenceLabel,
  presenceMapFromState,
  subscribeOnlineHubPresence,
  type PresenceChannelLike,
  type PresenceClientLike,
  type PresencePayload,
} from "./onlinePresence";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) throw new Error(`${label}: expected ${right}, got ${left}`);
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

assertEqual(normalizePresenceStatus("online"), "online", "online stays online");
assertEqual(normalizePresenceStatus("in_game"), "in_game", "in_game stays in_game");
assertEqual(normalizePresenceStatus("away"), "away", "away stays away");
assertEqual(normalizePresenceStatus("offline"), "offline", "offline stays offline");
assertEqual(normalizePresenceStatus("busy"), "offline", "unknown status falls back to offline");
assertEqual(normalizePresenceStatus(null), "offline", "null status falls back to offline");

assertEqual(presenceLabel("online"), "ONLINE", "online label");
assertEqual(presenceLabel("in_game"), "IN GAME", "in game label");
assertEqual(presenceLabel("away"), "AWAY", "away label");
assertEqual(presenceLabel("offline"), "OFFLINE", "offline label");

assertEqual(isListedOnline("online"), true, "online is listed online");
assertEqual(isListedOnline("away"), true, "away is listed online");
assertEqual(isListedOnline("in_game"), true, "in game is listed online");
assertEqual(isListedOnline("offline"), false, "offline is not listed online");

assertEqual(
  mergePresenceStatus({ realtimeConnected: true, realtimeStatus: "away", dbStatus: "online" }),
  "away",
  "realtime overrides db status",
);
assertEqual(
  mergePresenceStatus({ realtimeConnected: true, realtimeStatus: "in_game", dbStatus: "offline" }),
  "in_game",
  "realtime in_game overrides db offline",
);
assertEqual(
  mergePresenceStatus({ realtimeConnected: true, realtimeStatus: null, dbStatus: "online" }),
  "offline",
  "connected realtime without a payload is offline",
);
assertEqual(
  mergePresenceStatus({ realtimeConnected: false, realtimeStatus: "online", dbStatus: "away" }),
  "away",
  "disconnected realtime falls back to db status",
);
assertEqual(
  mergePresenceStatus({ realtimeConnected: false, dbStatus: null }),
  "offline",
  "missing db status falls back to offline",
);
assertEqual(
  mergePresenceStatus({ realtimeConnected: false, dbStatus: "nope" }),
  "offline",
  "invalid db status falls back to offline",
);

assertEqual(friendRowAccessibilityLabel("Ada", "online"), "Ada, ONLINE", "online a11y label");
assertEqual(friendRowAccessibilityLabel("Bea", "in_game"), "Bea, IN GAME", "in game a11y label");
assertEqual(friendRowAccessibilityLabel("Cy", "away"), "Cy, AWAY", "away a11y label");
assertEqual(friendRowAccessibilityLabel("Dee", "offline"), "Dee, OFFLINE", "offline a11y label");

assertDeepEqual(
  parsePresencePayload({ user_id: "u1", status: "online" }),
  { user_id: "u1", status: "online" },
  "parses a valid presence payload",
);
assertEqual(parsePresencePayload({ user_id: "u1", status: "ghost" }), null, "rejects unknown presence");
assertEqual(parsePresencePayload({ status: "online" }), null, "rejects missing user id");

assertDeepEqual(
  presenceMapFromState({
    u1: [{ user_id: "u1", status: "online" }],
    u2: [{ user_id: "u2", status: "away" }, { user_id: "u2", status: "in_game" }],
    bad: [{ hello: "world" }],
  }),
  { u1: "online", u2: "in_game" },
  "later presence payload for the same user wins",
);

assertEqual(ONLINE_HUB_PRESENCE_CHANNEL, "online-hub-presence", "presence channel name");

async function testSubscribeAndConnection() {
  const tracked: PresencePayload[] = [];
  const handlers: {
    sync: (() => void) | null;
    subscribe: ((status: string) => void) | null;
  } = { sync: null, subscribe: null };
  const state: Record<string, unknown> = {
    "user-1": [{ user_id: "user-1", status: "online" }],
  };

  const channel: PresenceChannelLike = {
    on(_type, filter, callback) {
      if (filter.event === "sync") handlers.sync = callback;
      return channel;
    },
    subscribe(callback) {
      handlers.subscribe = callback ?? null;
      return channel;
    },
    async track(payload) {
      tracked.push(payload);
    },
    async untrack() {},
    presenceState() {
      return state;
    },
  };

  const removed: PresenceChannelLike[] = [];
  const client: PresenceClientLike = {
    channel(name, options) {
      assertEqual(name, "online-hub-presence", "subscribes to the hub channel");
      assertEqual(options?.config?.presence?.key, "user-1", "presence key is the user id");
      return channel;
    },
    removeChannel(next) {
      removed.push(next);
    },
  };

  const snapshots: { presence: Record<string, string>; connected: boolean }[] = [];
  const handle = subscribeOnlineHubPresence({
    client,
    userId: "user-1",
    onSync(presence, connected) {
      snapshots.push({ presence, connected });
    },
  });

  handlers.subscribe?.("SUBSCRIBED");
  await Promise.resolve();
  assertDeepEqual(tracked, [{ user_id: "user-1", status: "online" }], "tracks own online presence");
  assertEqual(snapshots.at(-1)?.connected, true, "subscribed channel is connected");
  assertEqual(snapshots.at(-1)?.presence["user-1"], "online", "sync includes own presence");

  state["user-2"] = [{ user_id: "user-2", status: "away" }];
  handlers.sync?.();
  assertEqual(snapshots.at(-1)?.presence["user-2"], "away", "friend presence updates on sync");

  handlers.subscribe?.("CHANNEL_ERROR");
  assertEqual(snapshots.at(-1)?.connected, false, "channel error marks realtime disconnected");

  await handle.stop();
  assertEqual(removed.length, 1, "stop removes the channel");

  const online = await checkOnlineHubConnection({
    url: "https://example.supabase.co",
    fetchImpl: (async () => ({ ok: true, status: 200 }) as Response) as typeof fetch,
  });
  assertEqual(online, true, "reachable supabase counts as online");

  const offline = await checkOnlineHubConnection({
    url: "https://example.supabase.co",
    fetchImpl: (async () => {
      throw new Error("network");
    }) as typeof fetch,
  });
  assertEqual(offline, false, "failed fetch counts as offline");

  const hinted = await checkOnlineHubConnection({ onlineHint: false, url: "https://example.supabase.co" });
  assertEqual(hinted, false, "offline hint skips the network");
}

void testSubscribeAndConnection().then(() => {
  console.log("onlinePresence.test.ts passed");
});
