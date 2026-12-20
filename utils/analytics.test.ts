import {
  ANALYTICS_CONSENT_DENIED,
  ANALYTICS_CONSENT_GRANTED,
  ANALYTICS_CONSENT_KEY,
  configureAnalytics,
  createMemoryAnalyticsSink,
  createMemoryConsentStore,
  getAnalyticsConsent,
  hydrateAnalyticsConsent,
  payloadContainsPii,
  resetAnalyticsForTests,
  sanitizeAnalyticsPayload,
  setAnalyticsConsent,
  track,
  trackOnlineMatchFound,
  trackOnlineMatchStarted,
  trackOnlineSignIn,
} from "./analytics";
import {
  connectedLobbySize,
  noteOnlineLobbyRoster,
  noteOnlineMatchCompleted,
  noteOnlineMatchLeftEarly,
  noteOnlineMatchStarted,
  noteOnlinePhase,
  noteOnlineQueueJoined,
  noteOnlineReadyTimeoutKick,
  noteOnlineReportSent,
  noteOnlineSignIn,
  resetOnlineAnalyticsSession,
} from "./onlineAnalytics";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) throw new Error(`${label}: expected ${right}, got ${left}`);
}

function eventNames(events: { name: string }[]): string {
  return events.map((event) => event.name).join(",");
}

async function withGrantedSink() {
  resetAnalyticsForTests();
  resetOnlineAnalyticsSession();
  const sink = createMemoryAnalyticsSink();
  const store = createMemoryConsentStore();
  configureAnalytics({ sink, consentStore: store });
  await setAnalyticsConsent(true);
  sink.clear();
  return { sink, store };
}

void (async () => {
  resetAnalyticsForTests();
  const deniedSink = createMemoryAnalyticsSink();
  configureAnalytics({ sink: deniedSink, consentStore: createMemoryConsentStore() });
  assertEqual(getAnalyticsConsent(), false, "ON-17 default consent is off");
  assertEqual(trackOnlineSignIn("email"), false, "sign-in is dropped before consent");
  assertEqual(deniedSink.events.length, 0, "denied consent delivers nothing");

  const { sink, store } = await withGrantedSink();

  assertEqual(track("online_sign_in", { method: "email" }), true, "email sign-in tracks");
  assertEqual(track("online_sign_in", { method: "google" }), true, "google sign-in tracks");
  assertEqual(track("online_sign_in", { method: "apple" }), true, "apple sign-in tracks");
  assertEqual(track("online_queue_joined"), true, "queue joined tracks");
  assertEqual(track("online_match_found", { waitMs: 1250 }), true, "match found tracks");
  assertEqual(track("online_match_started", { lobbySize: 4 }), true, "match started tracks");
  assertEqual(track("online_ready_timeout_kick"), true, "ready timeout tracks");
  assertEqual(track("online_match_completed"), true, "match completed tracks");
  assertEqual(track("online_match_left_early"), true, "left early tracks");
  assertEqual(track("online_report_sent"), true, "report sent tracks");

  assertDeepEqual(
    sink.events.map((event) => ({ name: event.name, payload: event.payload })),
    [
      { name: "online_sign_in", payload: { method: "email" } },
      { name: "online_sign_in", payload: { method: "google" } },
      { name: "online_sign_in", payload: { method: "apple" } },
      { name: "online_queue_joined", payload: {} },
      { name: "online_match_found", payload: { waitMs: 1250 } },
      { name: "online_match_started", payload: { lobbySize: 4 } },
      { name: "online_ready_timeout_kick", payload: {} },
      { name: "online_match_completed", payload: {} },
      { name: "online_match_left_early", payload: {} },
      { name: "online_report_sent", payload: {} },
    ],
    "each event reaches the sink with its typed payload",
  );

  sink.clear();
  await setAnalyticsConsent(false);
  assertEqual(getAnalyticsConsent(), false, "consent can be revoked");
  assertEqual(store.snapshot()[ANALYTICS_CONSENT_KEY], ANALYTICS_CONSENT_DENIED, "revoked consent is persisted");
  assertEqual(track("online_queue_joined"), false, "revoked consent drops queue joined");
  assertEqual(trackOnlineMatchFound(10), false, "revoked consent drops match found");
  assertEqual(sink.events.length, 0, "no events after consent is withdrawn");

  await setAnalyticsConsent(true);
  assertEqual(store.snapshot()[ANALYTICS_CONSENT_KEY], ANALYTICS_CONSENT_GRANTED, "granted consent is persisted");
  resetAnalyticsForTests();
  const restored = createMemoryAnalyticsSink();
  configureAnalytics({
    sink: restored,
    consentStore: createMemoryConsentStore({ [ANALYTICS_CONSENT_KEY]: ANALYTICS_CONSENT_GRANTED }),
  });
  assertEqual(await hydrateAnalyticsConsent(), true, "hydrate restores granted consent");
  assertEqual(track("online_report_sent"), true, "hydrated consent delivers events");
  assertEqual(restored.events[0]?.name, "online_report_sent", "hydrated sink receives the event");

  resetAnalyticsForTests();
  const unsetStore = createMemoryConsentStore();
  configureAnalytics({ sink: createMemoryAnalyticsSink(), consentStore: unsetStore });
  assertEqual(await hydrateAnalyticsConsent(), false, "missing preference hydrates as denied");

  const piiSink = createMemoryAnalyticsSink();
  resetAnalyticsForTests();
  configureAnalytics({ sink: piiSink, consentStore: createMemoryConsentStore() });
  await setAnalyticsConsent(true);
  piiSink.clear();

  const dirtySignIn = {
    method: "google",
    email: "player@example.com",
    token: "secret-token",
    accessToken: "access",
    refreshToken: "refresh",
    password: "hunter2",
    phone: "555-0100",
    ip: "127.0.0.1",
  };
  assertEqual(track("online_sign_in", dirtySignIn as never), true, "sign-in still tracks after stripping PII");
  assertDeepEqual(piiSink.events[0]?.payload, { method: "google" }, "sign-in payload keeps only method");
  assertEqual(payloadContainsPii(piiSink.events[0]?.payload), false, "delivered sign-in payload has no PII");

  piiSink.clear();
  assertEqual(
    track("online_match_found", {
      waitMs: 800,
      email: "player@example.com",
      accessToken: "tok",
    } as never),
    true,
    "match found strips extra keys",
  );
  assertDeepEqual(piiSink.events[0]?.payload, { waitMs: 800 }, "match found keeps waitMs only");

  piiSink.clear();
  assertEqual(
    track("online_match_started", {
      lobbySize: 6,
      refreshToken: "refresh",
      password: "nope",
    } as never),
    true,
    "match started strips extra keys",
  );
  assertDeepEqual(piiSink.events[0]?.payload, { lobbySize: 6 }, "match started keeps lobbySize only");

  piiSink.clear();
  assertEqual(
    track("online_queue_joined", {
      email: "player@example.com",
      token: "abc",
    } as never),
    true,
    "empty events still send after stripping",
  );
  assertDeepEqual(piiSink.events[0]?.payload, {}, "queue joined payload stays empty");

  for (const event of piiSink.events) {
    assertEqual(payloadContainsPii(event.payload), false, `${event.name} sink payload has no PII`);
    const keys = Object.keys(event.payload).map((key) => key.toLowerCase());
    for (const banned of ["email", "token", "accesstoken", "refreshtoken", "password", "phone", "ip"]) {
      assert(!keys.includes(banned), `${event.name} does not include ${banned}`);
    }
  }

  assertEqual(
    sanitizeAnalyticsPayload("online_sign_in", { method: "guest", email: "a@b.c" }),
    null,
    "guest is not a valid online sign-in method",
  );
  assertDeepEqual(
    sanitizeAnalyticsPayload("online_sign_in", dirtySignIn),
    { method: "google" },
    "sanitize drops every PII key",
  );

  const flow = await withGrantedSink();
  noteOnlineSignIn("apple");
  noteOnlineQueueJoined(1_000);
  noteOnlineLobbyRoster([{ isConnected: true }, { isConnected: true }], 1_400);
  assertEqual(flow.sink.events.some((event) => event.name === "online_match_found"), false, "match is not found below 3 players");
  noteOnlineLobbyRoster(
    [{ isConnected: true }, { isConnected: true }, { isConnected: true }, { isConnected: false }],
    2_250,
  );
  noteOnlinePhase({ phase: "lobby", lobbySize: 3 });
  noteOnlinePhase({ phase: "chart", lobbySize: 3 });
  noteOnlineMatchStarted(3);
  noteOnlineMatchCompleted();
  noteOnlineMatchCompleted();
  noteOnlineReadyTimeoutKick();
  noteOnlineReportSent();
  noteOnlineMatchLeftEarly({ matchKind: "online", phase: "playing", gameOver: false });

  assertEqual(eventNames(flow.sink.events), [
    "online_sign_in",
    "online_queue_joined",
    "online_match_found",
    "online_match_started",
    "online_match_completed",
    "online_ready_timeout_kick",
    "online_report_sent",
  ].join(","), "online session helpers fire each event once");

  const found = flow.sink.events.find((event) => event.name === "online_match_found");
  assertDeepEqual(found?.payload, { waitMs: 1250 }, "waitMs is elapsed time from queue join to match found");
  const started = flow.sink.events.find((event) => event.name === "online_match_started");
  assertDeepEqual(started?.payload, { lobbySize: 3 }, "match started records lobby size");
  assertEqual(connectedLobbySize([{ isConnected: true }, { isConnected: false }]), 1, "disconnected seats are excluded");

  const early = await withGrantedSink();
  noteOnlineQueueJoined(5_000);
  noteOnlineMatchLeftEarly({ matchKind: "online", phase: "lobby", gameOver: false });
  assertEqual(early.sink.events.some((event) => event.name === "online_match_left_early"), false, "leaving the lobby is not leaving a match early");
  noteOnlinePhase({ phase: "playing", lobbySize: 5 });
  noteOnlineMatchLeftEarly({ matchKind: "online", phase: "playing", gameOver: false });
  noteOnlineMatchLeftEarly({ matchKind: "online", phase: "playing", gameOver: false });
  assertEqual(
    early.sink.events.filter((event) => event.name === "online_match_left_early").length,
    1,
    "left early fires once during an in-progress match",
  );

  const gated = createMemoryAnalyticsSink();
  resetAnalyticsForTests();
  resetOnlineAnalyticsSession();
  configureAnalytics({ sink: gated, consentStore: createMemoryConsentStore() });
  await setAnalyticsConsent(false);
  noteOnlineSignIn("email");
  noteOnlineQueueJoined(0);
  noteOnlineLobbyRoster([{ isConnected: true }, { isConnected: true }, { isConnected: true }], 50);
  noteOnlineMatchStarted(3);
  noteOnlineMatchCompleted();
  noteOnlineReadyTimeoutKick();
  noteOnlineReportSent();
  noteOnlineMatchLeftEarly({ matchKind: "online", phase: "chart" });
  assertEqual(gated.events.length, 0, "session helpers honor consent gating");

  console.log("analytics.test.ts passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
