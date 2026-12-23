import { findLocalPlayer } from "./localPlayer";
import {
  COUNTDOWN_TICK_MS,
  ONLINE_MAX_PLAYERS,
  ONLINE_MIN_PLAYERS,
  DISPLAY_NAME_NOT_ALLOWED_CODE,
  DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE,
  ONLINE_ROOM_NAME,
  SIGN_IN_AGAIN_MESSAGE,
  SINGLE_HOME_RENAME_ROUTE,
  TOKEN_REFRESH_SKEW_MS,
  buildOnlineJoinOptions,
  countdownCancelledCopy,
  countdownSecondsRemaining,
  deriveMatchmakingStatus,
  isDisplayNameNotAllowedJoinError,
  matchExitRoute,
  matchLobbyRoute,
  needMorePlayersLabel,
  onlineJoinErrorMessage,
  readCountdownCancelReason,
  resolveOnlineAccessToken,
  shouldRefreshAccessToken,
  waitingForMorePlayersText,
  type AuthSessionClient,
  type MatchmakingPlayer,
} from "./matchmaking";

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

function player(id: string, name: string, isReady: boolean, isConnected = true): MatchmakingPlayer {
  return { id, name, isReady, isConnected };
}

function fakeAuth(options: {
  session?: { access_token?: string | null; expires_at?: number | null } | null;
  refreshed?: { access_token?: string | null; expires_at?: number | null } | null;
  getError?: unknown;
  refreshError?: unknown;
}): AuthSessionClient & { refreshCalls: number } {
  const client = {
    refreshCalls: 0,
    async getSession() {
      return { data: { session: options.session ?? null }, error: options.getError ?? null };
    },
    async refreshSession() {
      client.refreshCalls += 1;
      return { data: { session: options.refreshed ?? null }, error: options.refreshError ?? null };
    },
  };
  return client;
}

export async function runMatchmakingTests(): Promise<void> {
  assertEqual(ONLINE_ROOM_NAME, "online", "online room name");
  assertEqual(ONLINE_MIN_PLAYERS, 3, "online min players");
  assertEqual(ONLINE_MAX_PLAYERS, 12, "online max players");
  assertEqual(COUNTDOWN_TICK_MS, 100, "countdown ticks about every 100ms");

  assertEqual(waitingForMorePlayersText(1), "Waiting for 2 more players", "two seats still needed");
  assertEqual(waitingForMorePlayersText(2), "Waiting for 1 more player", "one seat still needed");
  assertEqual(waitingForMorePlayersText(0), "Waiting for 3 more players", "empty lobby still needs three");
  assertEqual(needMorePlayersLabel(2), "NEED 1 MORE", "mock subtitle for one missing player");
  assertEqual(needMorePlayersLabel(1), "NEED 2 MORE", "mock subtitle for two missing players");

  const now = 1_700_000_000_000;
  assertEqual(countdownSecondsRemaining(now + 5000, now), 5, "five seconds remain at countdown start");
  assertEqual(countdownSecondsRemaining(now + 4100, now), 5, "ceil keeps 5 until a full second elapses");
  assertEqual(countdownSecondsRemaining(now + 4000, now), 4, "four seconds remain");
  assertEqual(countdownSecondsRemaining(now + 1, now), 1, "a leftover millisecond still shows 1");
  assertEqual(countdownSecondsRemaining(now, now), 0, "countdown hits zero at startsAt");
  assertEqual(countdownSecondsRemaining(now - 250, now), 0, "past startsAt stays at zero");
  assertEqual(countdownSecondsRemaining(0, now), 0, "idle startsAt is not a countdown");

  assertEqual(shouldRefreshAccessToken(Math.floor(now / 1000) + 120, now), false, "token with two minutes left stays");
  assertEqual(
    shouldRefreshAccessToken(Math.floor((now + TOKEN_REFRESH_SKEW_MS) / 1000), now),
    true,
    "token inside the refresh skew is renewed",
  );
  assertEqual(shouldRefreshAccessToken(undefined, now), true, "missing expiry refreshes");

  const fresh = fakeAuth({
    session: { access_token: "fresh-token", expires_at: Math.floor(now / 1000) + 600 },
  });
  assertDeepEqual(
    await resolveOnlineAccessToken(fresh, now),
    { ok: true, accessToken: "fresh-token" },
    "fresh session token is reused",
  );
  assertEqual(fresh.refreshCalls, 0, "fresh token does not refresh");

  const near = fakeAuth({
    session: { access_token: "old-token", expires_at: Math.floor(now / 1000) + 10 },
    refreshed: { access_token: "new-token", expires_at: Math.floor(now / 1000) + 3600 },
  });
  assertDeepEqual(
    await resolveOnlineAccessToken(near, now),
    { ok: true, accessToken: "new-token" },
    "near-expiry token is refreshed",
  );
  assertEqual(near.refreshCalls, 1, "near-expiry token refreshes once");

  const signedOut = fakeAuth({ session: null });
  assertDeepEqual(
    await resolveOnlineAccessToken(signedOut, now),
    { ok: false, message: SIGN_IN_AGAIN_MESSAGE },
    "missing session asks the player to sign in again",
  );

  const refreshFailed = fakeAuth({
    session: { access_token: "old-token", expires_at: Math.floor(now / 1000) + 5 },
    refreshError: new Error("refresh failed"),
  });
  assertDeepEqual(
    await resolveOnlineAccessToken(refreshFailed, now),
    { ok: false, message: SIGN_IN_AGAIN_MESSAGE },
    "failed refresh asks the player to sign in again",
  );

  assertDeepEqual(
    buildOnlineJoinOptions("  abc.def  "),
    { accessToken: "abc.def", token: "abc.def" },
    "join options send accessToken and token",
  );

  assertEqual(readCountdownCancelReason({ reason: "A new player joined" }), "A new player joined", "cancel reason");
  assertEqual(readCountdownCancelReason({ reason: "  " }), null, "blank cancel reason");
  assertEqual(countdownCancelledCopy("Max is not ready"), "Countdown cancelled: Max is not ready", "cancel copy");

  assertEqual(onlineJoinErrorMessage(new Error("AUTH_EXPIRED: Please sign in again")), SIGN_IN_AGAIN_MESSAGE, "auth error copy");
  assertEqual(
    onlineJoinErrorMessage(new Error("USER_BANNED: You are banned.")),
    "You are banned.",
    "ban message is shown",
  );

  const blockedJoin = new Error(
    `${DISPLAY_NAME_NOT_ALLOWED_CODE}: That display name isn't allowed. Please pick a new display name.`,
  );
  assertEqual(isDisplayNameNotAllowedJoinError(blockedJoin), true, "coded join rejection is detected");
  assertEqual(
    onlineJoinErrorMessage(blockedJoin),
    DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE,
    "join rejection uses the friendly profile prompt",
  );
  assertEqual(
    onlineJoinErrorMessage(blockedJoin).toLowerCase().includes("fuck"),
    false,
    "join rejection copy never repeats a blocked word",
  );
  assertEqual(
    isDisplayNameNotAllowedJoinError({ code: DISPLAY_NAME_NOT_ALLOWED_CODE, message: "nope" }),
    true,
    "error.code DISPLAY_NAME_NOT_ALLOWED is detected",
  );
  assertEqual(
    isDisplayNameNotAllowedJoinError(new Error(DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE)),
    true,
    "friendly join copy without a code is still detected",
  );
  assertEqual(
    isDisplayNameNotAllowedJoinError(new Error("USER_BANNED: You are banned.")),
    false,
    "other join errors are not display-name rejections",
  );
  assertEqual(SINGLE_HOME_RENAME_ROUTE, "/single/home?rename=1", "rename route opens home profile");
  assertEqual(
    DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE,
    "Your display name isn't allowed. Please update it in your Profile.",
    "join copy matches the ON-15 contract",
  );

  const connecting = deriveMatchmakingStatus({
    connecting: true,
    players: [],
    startsAt: 0,
    nowMs: now,
  });
  assertEqual(connecting.phase, "connecting", "connecting phase");
  assertEqual(connecting.title, "FINDING PLAYERS…", "connecting title");

  const waiting = deriveMatchmakingStatus({
    connecting: false,
    players: [player("a", "Jimmy", false), player("b", "Max", true)],
    startsAt: 0,
    nowMs: now,
    gamePhase: "lobby",
  });
  assertEqual(waiting.phase, "waiting-for-players", "under 3 stays waiting");
  assertEqual(waiting.waitingForMoreCopy, "Waiting for 1 more player", "waiting copy under 3");
  assertEqual(waiting.subtitle, "2 / 12 PLAYERS · NEED 1 MORE", "waiting subtitle");
  assertEqual(waiting.banner, "ONLINE MATCH", "waiting banner");
  assertEqual(waiting.title, "WAITING FOR PLAYERS", "short wait keeps the default title");

  const longWait = deriveMatchmakingStatus({
    connecting: false,
    players: [player("a", "Jimmy", false), player("b", "Max", true)],
    startsAt: 0,
    nowMs: now,
    gamePhase: "lobby",
    longWait: true,
  });
  assertEqual(longWait.title, "STILL LOOKING FOR PLAYERS…", "long wait title");
  assertEqual(longWait.phase, "waiting-for-players", "long wait stays under 3 players");

  const readyWait = deriveMatchmakingStatus({
    connecting: false,
    players: [player("a", "Jimmy", true), player("b", "Max", false), player("c", "Ava", true)],
    startsAt: 0,
    nowMs: now,
    gamePhase: "lobby",
  });
  assertEqual(readyWait.phase, "waiting-for-ready", "3+ not all ready");
  assertEqual(readyWait.subtitle, "2/3 players ready · Tap Ready when you're set!", "ready wait copy");

  const countdown = deriveMatchmakingStatus({
    connecting: false,
    players: [
      player("a", "Jimmy", true),
      player("b", "Max", true),
      player("c", "Ava", true),
      player("d", "Sam", true),
    ],
    startsAt: now + 5000,
    nowMs: now,
    gamePhase: "lobby",
  });
  assertEqual(countdown.phase, "countdown", "startsAt drives countdown");
  assertEqual(countdown.title, "STARTING IN 5…", "countdown title");
  assertEqual(countdown.subtitle, "ALL 4 PLAYERS READY · GET SET!", "countdown subtitle");
  assertEqual(countdown.banner, "ALL READY!", "countdown banner");
  assertEqual(countdown.countdownSeconds, 5, "countdown seconds");

  const later = deriveMatchmakingStatus({
    connecting: false,
    players: [
      player("a", "Jimmy", true),
      player("b", "Max", true),
      player("c", "Ava", true),
      player("d", "Sam", true),
    ],
    startsAt: now + 5000,
    nowMs: now + 2100,
    gamePhase: "lobby",
  });
  assertEqual(later.countdownSeconds, 3, "countdown stays locked to startsAt");

  assertEqual(matchExitRoute("online"), "/single/home", "online leave returns to the hub");
  assertEqual(matchExitRoute("party"), "/", "party leave returns to mode select");
  assertEqual(matchLobbyRoute("online"), "/single/matchmaking", "online lobby route");
  assertEqual(matchLobbyRoute("party"), "/lobby", "party lobby route");

  const seats = [
    { id: "sess-1", name: "Jimmy" },
    { id: "sess-2", name: "Jimmy" },
  ];
  assertEqual(findLocalPlayer(seats, "sess-2", "Jimmy")?.id, "sess-2", "session id wins over duplicate names");
  assertEqual(findLocalPlayer(seats, "", "Jimmy")?.id, "sess-1", "party fallback still matches by name");
}

void runMatchmakingTests();
