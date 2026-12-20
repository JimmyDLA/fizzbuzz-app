import {
  BLOCKED_PLAYER_NAME,
  DEFAULT_SUPPORT_EMAIL,
  REPORT_NOTE_MAX_LENGTH,
  REPORT_RATE_LIMITED_CODE,
  REPORT_RATE_LIMITED_MESSAGE,
  REPORT_REASONS,
  blockPlayer,
  canModerateOnlinePlayer,
  fetchBlockedUsers,
  getVisiblePlayerName,
  matchIdForReport,
  normalizeReportNote,
  reportErrorMessage,
  reportPlayer,
  supportEmail,
  supportMailtoUrl,
  unblockPlayer,
  ModerationError,
} from "./moderation";
import {
  addBlockedUserId,
  blockUserAndRemember,
  clearBlockedUserIds,
  getBlockedUserIds,
  resetBlockedUsersForTests,
  setBlockedUserIds,
  unblockUserAndRemember,
} from "./blockedUsers";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const MATCH_ID = "33333333-3333-4333-8333-333333333333";

type Call = { url: string; init: RequestInit };

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function fakeFetch(handler: (url: string, init: RequestInit) => { status: number; body: unknown }): {
  fetchImpl: typeof fetch;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const result = handler(String(url), init ?? {});
    return jsonResponse(result.status, result.body);
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const options = (fetchImpl: typeof fetch) => ({
  httpUrl: "https://play.example.com",
  accessToken: "token-1",
  fetchImpl,
});

async function run(): Promise<void> {
  assertEqual(supportEmail(""), DEFAULT_SUPPORT_EMAIL, "blank env uses the default support email");
  assertEqual(supportEmail("  help@example.com  "), "help@example.com", "configured support email wins");
  assertEqual(supportMailtoUrl("help@example.com"), "mailto:help@example.com", "mailto url");
  assertEqual(normalizeReportNote("  hi  "), "hi", "notes are trimmed");
  assertEqual(normalizeReportNote("   "), null, "blank notes become null");
  assertEqual(normalizeReportNote("x".repeat(520))?.length, REPORT_NOTE_MAX_LENGTH, "notes cap at 500");
  assertEqual(matchIdForReport("room-abc"), null, "non-uuid room ids are omitted");
  assertEqual(matchIdForReport(MATCH_ID), MATCH_ID, "uuid match ids are kept");

  assertEqual(getVisiblePlayerName(USER_B, "Alex", [USER_B]), BLOCKED_PLAYER_NAME, "blocked user is masked");
  assertEqual(getVisiblePlayerName(USER_A, "Alex", [USER_B]), "Alex", "unblocked user keeps their name");
  assertEqual(getVisiblePlayerName("", "Party Pat", [USER_B]), "Party Pat", "missing user id is not masked");
  assertEqual(
    canModerateOnlinePlayer({ matchKind: "online", isSelf: false, userId: USER_B }),
    true,
    "other online players with a user id can be moderated",
  );
  assertEqual(
    canModerateOnlinePlayer({ matchKind: "party", isSelf: false, userId: USER_B }),
    false,
    "party players cannot be reported",
  );
  assertEqual(
    canModerateOnlinePlayer({ matchKind: "online", isSelf: true, userId: USER_A }),
    false,
    "self cannot be reported",
  );
  assertEqual(
    canModerateOnlinePlayer({ matchKind: "online", isSelf: false, userId: "" }),
    false,
    "players without a user id cannot be reported",
  );

  for (const reason of REPORT_REASONS) {
    const { fetchImpl, calls } = fakeFetch(() => ({
      status: 201,
      body: { reportedUserId: USER_B, reason, matchId: MATCH_ID },
    }));
    const result = await reportPlayer(
      { reportedUserId: USER_B, matchId: MATCH_ID, reason, note: "  note  " },
      options(fetchImpl),
    );
    assertEqual(result.reason, reason, `report accepts ${reason}`);
    const body = JSON.parse(String(calls[0]?.init.body));
    assertEqual(body.reason, reason, `report body sends ${reason}`);
    assertEqual(body.note, "note", "report body trims the note");
    assertEqual(body.matchId, MATCH_ID, "report body includes matchId");
    assertEqual(
      (calls[0]?.init.headers as Record<string, string>).Authorization,
      "Bearer token-1",
      "report sends the session token",
    );
    assert(String(calls[0]?.url).endsWith("/api/online/reports"), "report hits the reports path");
  }

  const rate = fakeFetch(() => ({
    status: 429,
    body: { error: REPORT_RATE_LIMITED_CODE, message: "slow down" },
  }));
  try {
    await reportPlayer({ reportedUserId: USER_B, reason: "other" }, options(rate.fetchImpl));
    throw new Error("rate limited report should throw");
  } catch (error) {
    assert(error instanceof ModerationError, "rate limit throws ModerationError");
    assertEqual((error as ModerationError).code, REPORT_RATE_LIMITED_CODE, "rate limit code");
    assertEqual(reportErrorMessage(error), REPORT_RATE_LIMITED_MESSAGE, "friendly rate-limit copy");
  }

  const listed = fakeFetch(() => ({ status: 200, body: { blockedUserIds: [USER_B, ""] } }));
  const ids = await fetchBlockedUsers(options(listed.fetchImpl));
  assertEqual(ids.join(","), USER_B, "fetchBlockedUsers reads blocked ids");

  const blocked = fakeFetch(() => ({ status: 200, body: { blockedUserId: USER_B } }));
  const blockResult = await blockPlayer(USER_B, options(blocked.fetchImpl));
  assertEqual(blockResult.blockedUserId, USER_B, "blockPlayer returns the blocked id");
  assertEqual(JSON.parse(String(blocked.calls[0]?.init.body)).blockedUserId, USER_B, "block body");

  const unblocked = fakeFetch(() => ({ status: 200, body: { unblockedUserId: USER_B } }));
  const unblockResult = await unblockPlayer(USER_B, options(unblocked.fetchImpl));
  assertEqual(unblockResult.unblockedUserId, USER_B, "unblockPlayer returns the unblocked id");
  assert(String(unblocked.calls[0]?.url).includes(`/api/online/blocks/${USER_B}`), "unblock hits delete path");
  assertEqual(unblocked.calls[0]?.init.method, "DELETE", "unblock uses DELETE");

  resetBlockedUsersForTests();
  setBlockedUserIds([USER_B]);
  assertEqual(getBlockedUserIds().has(USER_B), true, "blocked set stores ids");
  const optimistic = fakeFetch((url) => {
    if (url.endsWith("/api/online/blocks")) return { status: 200, body: { blockedUserId: USER_A } };
    return { status: 200, body: { unblockedUserId: USER_A } };
  });
  await blockUserAndRemember(USER_A, options(optimistic.fetchImpl));
  assertEqual(getBlockedUserIds().has(USER_A), true, "block updates the set immediately");
  await unblockUserAndRemember(USER_A, options(optimistic.fetchImpl));
  assertEqual(getBlockedUserIds().has(USER_A), false, "unblock updates the set immediately");
  addBlockedUserId(USER_B);
  clearBlockedUserIds();
  assertEqual(getBlockedUserIds().size, 0, "sign-out clears blocked users");
  resetBlockedUsersForTests();

  console.log("moderation.test.ts passed");
}

void run();
