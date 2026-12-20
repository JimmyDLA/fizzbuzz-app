import {
  ONLINE_PRESENCE_POLL_MS,
  createOnlinePresencePoller,
  onlinePresenceView,
  type OnlinePresenceState,
} from "../utils/onlinePlayerCount";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

/**
 * The hook is a thin focus wrapper around this poller: start on focus,
 * stop on blur/unmount, keep the last snapshot across a later failure.
 */
async function testFocusLifecycle() {
  const states: OnlinePresenceState[] = [];
  let fetchCount = 0;
  const clock: { tick: (() => void) | null } = { tick: null };
  let last: OnlinePresenceState["snapshot"] = null;

  const makePoller = () =>
    createOnlinePresencePoller({
      httpUrl: "http://example.test",
      intervalMs: ONLINE_PRESENCE_POLL_MS,
      getLastSnapshot: () => last,
      fetchImpl: (async () => {
        fetchCount += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            onlinePlayers: 1,
            waitingInLobby: 1,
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
        last = state.snapshot;
        states.push(state);
      },
    });

  const focused = makePoller();
  focused.start();
  await flush();
  assertEqual(fetchCount, 1, "focus fetches immediately");
  assertEqual(onlinePresenceView(states.at(-1)!).countLabel, "1 player online", "singular count after focus");

  focused.stop();
  assertEqual(clock.tick, null, "blur stops polling");

  const refocused = makePoller();
  refocused.start();
  assertEqual(states.at(-1)?.snapshot?.onlinePlayers, 1, "refocus keeps the last known count");
  await flush();
  assertEqual(fetchCount, 2, "refocus fetches again");
  refocused.stop();
}

void testFocusLifecycle().then(() => {
  console.log("useOnlinePresence.test.ts passed");
});
