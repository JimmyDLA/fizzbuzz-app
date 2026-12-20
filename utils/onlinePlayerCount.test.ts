import {
  LOW_COUNT_PROMPT_BODY,
  ONLINE_PLAYERS_LOADING_LABEL,
  ONLINE_PRESENCE_PATH,
  ONLINE_PRESENCE_POLL_MS,
  createOnlinePresencePoller,
  fetchOnlinePresence,
  formatOnlinePlayersLabel,
  formatWaitingInLobbyLabel,
  isLowOnlineCount,
  onlinePresenceUrl,
  onlinePresenceView,
  parseOnlinePresence,
  shouldShowLowCountPrompt,
  type OnlinePresenceSnapshot,
  type OnlinePresenceState,
} from "./onlinePlayerCount";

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

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

const SAMPLE: OnlinePresenceSnapshot = {
  onlinePlayers: 12,
  waitingInLobby: 2,
  activeRooms: 3,
  cachedAt: "2026-12-20T03:45:50.099Z",
};

assertDeepEqual(
  parseOnlinePresence({
    onlinePlayers: 0,
    waitingInLobby: 0,
    activeRooms: 0,
    cachedAt: "2026-12-20T03:45:50.099Z",
  }),
  { onlinePlayers: 0, waitingInLobby: 0, activeRooms: 0, cachedAt: "2026-12-20T03:45:50.099Z" },
  "parses a zero snapshot",
);
assertDeepEqual(parseOnlinePresence(SAMPLE), SAMPLE, "parses a full snapshot");
assertEqual(parseOnlinePresence(null), null, "rejects null");
assertEqual(parseOnlinePresence({ onlinePlayers: -1 }), null, "rejects negative players");
assertEqual(parseOnlinePresence({ onlinePlayers: 1.5 }), null, "rejects fractional players");
assertEqual(parseOnlinePresence({ onlinePlayers: "12" }), null, "rejects string counts");
assertEqual(parseOnlinePresence({ waitingInLobby: 2 }), null, "rejects missing onlinePlayers");
assertDeepEqual(
  parseOnlinePresence({ onlinePlayers: 4 }),
  { onlinePlayers: 4, waitingInLobby: 0, activeRooms: 0, cachedAt: null },
  "defaults optional counters",
);

assertEqual(formatOnlinePlayersLabel(0), "0 players online", "zero players copy");
assertEqual(formatOnlinePlayersLabel(1), "1 player online", "singular player copy");
assertEqual(formatOnlinePlayersLabel(12), "12 players online", "plural players copy");
assertEqual(formatWaitingInLobbyLabel(0), null, "hides zero waiting");
assertEqual(formatWaitingInLobbyLabel(1), "1 waiting in lobby", "singular waiting copy");
assertEqual(formatWaitingInLobbyLabel(4), "4 waiting in lobby", "plural waiting copy");

assertEqual(isLowOnlineCount(0), true, "0 is a low count");
assertEqual(isLowOnlineCount(2), true, "2 is a low count");
assertEqual(isLowOnlineCount(3), false, "3 is enough to match");
assertEqual(ONLINE_PRESENCE_POLL_MS, 15000, "polls every 15s");
assertEqual(ONLINE_PRESENCE_PATH, "/api/online/presence", "presence path");
assertEqual(
  onlinePresenceUrl("http://localhost:2567/"),
  "http://localhost:2567/api/online/presence",
  "builds the presence URL from the HTTP origin",
);
assert(LOW_COUNT_PROMPT_BODY.includes("Party Mode"), "prompt mentions Party Mode");
assert(LOW_COUNT_PROMPT_BODY.includes("Practice"), "prompt mentions Practice");

const loadingView = onlinePresenceView({ status: "loading", snapshot: null });
assertEqual(loadingView.countLabel, ONLINE_PLAYERS_LOADING_LABEL, "loading label");
assertEqual(loadingView.showLowCountPrompt, false, "hides prompt while loading");
assertEqual(loadingView.loading, true, "loading flag");

const errorView = onlinePresenceView({ status: "error", snapshot: null });
assertEqual(errorView.countLabel, null, "failed first fetch hides the count");
assertEqual(errorView.showLowCountPrompt, false, "hides prompt after a failed first fetch");

const lowView = onlinePresenceView({ status: "ready", snapshot: { ...SAMPLE, onlinePlayers: 2, waitingInLobby: 1 } });
assertEqual(lowView.countLabel, "2 players online", "low confirmed count");
assertEqual(lowView.waitingLabel, "1 waiting in lobby", "waiting line when lobby has players");
assertEqual(lowView.showLowCountPrompt, true, "shows prompt when confirmed count is low");

const highView = onlinePresenceView({ status: "ready", snapshot: SAMPLE });
assertEqual(highView.countLabel, "12 players online", "healthy count");
assertEqual(highView.showLowCountPrompt, false, "hides prompt when count is high");

assertEqual(
  shouldShowLowCountPrompt({ status: "ready", snapshot: { ...SAMPLE, onlinePlayers: 0 } }),
  true,
  "zero confirmed players shows the prompt",
);
assertEqual(
  shouldShowLowCountPrompt({ status: "loading", snapshot: null }),
  false,
  "loading does not show the prompt",
);

async function testFetch() {
  const ok = await fetchOnlinePresence({
    httpUrl: "http://localhost:2567",
    fetchImpl: (async (url, init) => {
      assertEqual(String(url), "http://localhost:2567/api/online/presence", "fetch hits presence path");
      assertEqual(init?.method, "GET", "presence is a GET");
      return {
        ok: true,
        status: 200,
        json: async () => SAMPLE,
      } as Response;
    }) as typeof fetch,
  });
  assertEqual(ok.ok, true, "successful fetch");
  if (ok.ok) assertDeepEqual(ok.snapshot, SAMPLE, "successful fetch snapshot");

  const httpFail = await fetchOnlinePresence({
    httpUrl: "http://localhost:2567",
    fetchImpl: (async () =>
      ({
        ok: false,
        status: 503,
        json: async () => ({ error: "PRESENCE_UNAVAILABLE" }),
      }) as Response) as typeof fetch,
  });
  assertEqual(httpFail.ok, false, "503 is a failed fetch");

  const networkFail = await fetchOnlinePresence({
    httpUrl: "http://localhost:2567",
    fetchImpl: (async () => {
      throw new Error("offline");
    }) as typeof fetch,
  });
  assertEqual(networkFail.ok, false, "network errors fail cleanly");

  const invalid = await fetchOnlinePresence({
    httpUrl: "http://localhost:2567",
    fetchImpl: (async () =>
      ({
        ok: true,
        status: 200,
        json: async () => ({ hello: "world" }),
      }) as Response) as typeof fetch,
  });
  assertEqual(invalid.ok, false, "invalid JSON shape fails cleanly");

  const missing = await fetchOnlinePresence({ httpUrl: null });
  assertEqual(missing.ok, false, "missing server URL fails cleanly");
}

async function testPoller() {
  const states: OnlinePresenceState[] = [];
  let fetchCount = 0;
  const clock: { tick: (() => void) | null } = { tick: null };
  let failNext = false;

  const poller = createOnlinePresencePoller({
    httpUrl: "http://example.test",
    intervalMs: 15000,
    fetchImpl: (async () => {
      fetchCount += 1;
      if (failNext) throw new Error("offline");
      return {
        ok: true,
        status: 200,
        json: async () => ({
          onlinePlayers: fetchCount === 1 ? 2 : 12,
          waitingInLobby: 0,
          activeRooms: 1,
          cachedAt: "2026-12-20T03:45:50.099Z",
        }),
      } as Response;
    }) as typeof fetch,
    setIntervalImpl: ((fn: () => void) => {
      clock.tick = fn;
      return 1 as unknown as ReturnType<typeof setInterval>;
    }) as typeof setInterval,
    clearIntervalImpl: (() => {
      clock.tick = null;
    }) as typeof clearInterval,
    onChange: (state) => {
      states.push(state);
    },
  });

  poller.start();
  assertEqual(states[0]?.status, "loading", "start emits loading before the first snapshot");
  await flush();
  assertEqual(fetchCount, 1, "fetches on start");
  assertEqual(states.at(-1)?.snapshot?.onlinePlayers, 2, "first snapshot is stored");
  assertEqual(shouldShowLowCountPrompt(states.at(-1)!), true, "low first snapshot shows the prompt");

  clock.tick?.();
  await flush();
  assertEqual(fetchCount, 2, "interval triggers another fetch");
  assertEqual(states.at(-1)?.snapshot?.onlinePlayers, 12, "poll updates the count");
  assertEqual(shouldShowLowCountPrompt(states.at(-1)!), false, "higher count hides the prompt");

  failNext = true;
  clock.tick?.();
  await flush();
  assertEqual(fetchCount, 3, "failed poll still ran");
  assertEqual(states.at(-1)?.snapshot?.onlinePlayers, 12, "failed poll keeps the last count");
  assertEqual(states.at(-1)?.status, "ready", "failed poll with a snapshot stays ready");

  poller.stop();
  assertEqual(clock.tick, null, "stop clears the poll interval");
  const afterStop = fetchCount;
  await poller.refresh();
  assertEqual(fetchCount, afterStop, "refresh after stop does not fetch");
}

async function testFirstFetchFailure() {
  const states: OnlinePresenceState[] = [];
  const poller = createOnlinePresencePoller({
    httpUrl: "http://example.test",
    fetchImpl: (async () => {
      throw new Error("offline");
    }) as typeof fetch,
    setIntervalImpl: ((() => 1) as unknown) as typeof setInterval,
    clearIntervalImpl: (() => undefined) as typeof clearInterval,
    onChange: (state) => {
      states.push(state);
    },
  });
  poller.start();
  await flush();
  assertEqual(states.at(-1)?.status, "error", "first fetch failure is an error state");
  assertEqual(states.at(-1)?.snapshot, null, "first fetch failure has no snapshot");
  assertEqual(onlinePresenceView(states.at(-1)!).showLowCountPrompt, false, "error hides the prompt");
  poller.stop();
}

void Promise.all([testFetch(), testPoller(), testFirstFetchFailure()]).then(() => {
  console.log("onlinePlayerCount.test.ts passed");
});
