import {
  DISPLAY_NAME_COOLDOWN_DAYS,
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  DISPLAY_NAME_RULES_HINT,
  DISPLAY_NAME_VALIDATE_PATH,
  displayNameCooldown,
  displayNameCooldownOnDateMessage,
  displayNameRejectionMessage,
  needsDisplayNameOnboarding,
  parseDisplayNameServerResponse,
  saveOwnDisplayName,
  validateDisplayName,
  validateDisplayNameLocal,
} from "./displayName";
import type { OnlineHubClient, OnlineHubFilter } from "./friends";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

assertEqual(DISPLAY_NAME_MIN_LENGTH, 3, "min length is 3");
assertEqual(DISPLAY_NAME_MAX_LENGTH, 16, "max length is 16");
assertEqual(DISPLAY_NAME_COOLDOWN_DAYS, 7, "cooldown is 7 days");
assertEqual(
  DISPLAY_NAME_RULES_HINT,
  "3–16 characters · letters, numbers, spaces & basic punctuation",
  "rules hint matches the onboarding copy",
);

const validNames = ["Ada", "Player 1", "A.J.", "O'Neil", "Buzz!", "neo_01", "Hi-5"];
for (const name of validNames) {
  const result = validateDisplayNameLocal(name);
  assertEqual(result.ok, true, `${name} is valid`);
  if (result.ok) assertEqual(result.displayName, name, `${name} is kept`);
}

const trimmed = validateDisplayNameLocal("  Ada  ");
assertEqual(trimmed.ok, true, "surrounding spaces are trimmed");
if (trimmed.ok) assertEqual(trimmed.displayName, "Ada", "trimmed name is returned");

const tooShort = validateDisplayNameLocal("Al");
assertEqual(tooShort.ok, false, "two letters are too short");
if (!tooShort.ok) {
  assertEqual(tooShort.reason, "too_short", "too short reason");
  assertEqual(tooShort.message, displayNameRejectionMessage("too_short"), "too short message");
}

const tooLong = validateDisplayNameLocal("A".repeat(17));
assertEqual(tooLong.ok, false, "17 letters are too long");
if (!tooLong.ok) assertEqual(tooLong.reason, "too_long", "too long reason");

const invalid = validateDisplayNameLocal("Ada@Home");
assertEqual(invalid.ok, false, "at-sign is invalid");
if (!invalid.ok) assertEqual(invalid.reason, "invalid_chars", "invalid chars reason");

assertEqual(validateDisplayNameLocal("Ada#1").ok, false, "hash is invalid");
assertEqual(validateDisplayNameLocal("").ok, false, "empty name is too short");

assertEqual(displayNameRejectionMessage("too_short").toLowerCase().includes("too short"), true, "too short copy");
assertEqual(displayNameRejectionMessage("too_long").toLowerCase().includes("too long"), true, "too long copy");
assertEqual(
  displayNameRejectionMessage("invalid_chars").toLowerCase().includes("invalid characters"),
  true,
  "invalid chars copy",
);
assertEqual(displayNameRejectionMessage("not_allowed").toLowerCase().includes("not allowed"), true, "not allowed copy");
assertEqual(
  displayNameRejectionMessage("taken_in_room").toLowerCase().includes("taken in this room"),
  true,
  "taken in room copy",
);
assertEqual(displayNameRejectionMessage("cooldown").toLowerCase().includes("change your name"), true, "cooldown copy");

assertEqual(
  needsDisplayNameOnboarding({ display_name: "Ada", display_name_confirmed: false }),
  true,
  "unconfirmed profile needs onboarding",
);
assertEqual(
  needsDisplayNameOnboarding({ display_name: "", display_name_confirmed: true }),
  true,
  "empty name needs onboarding",
);
assertEqual(
  needsDisplayNameOnboarding({ display_name: "   ", display_name_confirmed: true }),
  true,
  "blank name needs onboarding",
);
assertEqual(needsDisplayNameOnboarding({ display_name: null }), true, "missing name needs onboarding");
assertEqual(
  needsDisplayNameOnboarding({ display_name: "Ada", display_name_confirmed: true }),
  false,
  "confirmed named profile skips onboarding",
);
assertEqual(needsDisplayNameOnboarding(null), false, "missing profile does not open onboarding yet");

const now = new Date("2026-12-20T12:00:00.000Z");
const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
const eightDaysAgo = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000).toISOString();
const exactlySeven = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

const active = displayNameCooldown(sixDaysAgo, now);
assertEqual(active.allowed, false, "rename is blocked inside 7 days");
assertEqual(active.remainingDays, 1, "one day remains after six days");
assert(active.message?.includes("You can change your name again"), "cooldown message is clear");

const expired = displayNameCooldown(eightDaysAgo, now);
assertEqual(expired.allowed, true, "rename is allowed after 7 days");
assertEqual(expired.message, null, "expired cooldown has no message");

const boundary = displayNameCooldown(exactlySeven, now);
assertEqual(boundary.allowed, true, "rename is allowed at exactly 7 days");

const neverChanged = displayNameCooldown(null, now);
assertEqual(neverChanged.allowed, true, "never-changed names can be edited");

const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
const fiveLeft = displayNameCooldown(twoDaysAgo, now);
assertEqual(fiveLeft.remainingDays, 5, "five days remain after two days");
assertEqual(fiveLeft.message, "You can change your name again in 5 days", "multi-day cooldown uses remaining days");
assertEqual(
  displayNameCooldownOnDateMessage(fiveLeft)?.startsWith("You can change your name again on "),
  true,
  "profile sheet uses the date form",
);

const accepted = parseDisplayNameServerResponse({ ok: true, displayName: "Ada" }, 200, "Ada");
assertEqual(accepted?.ok, true, "server ok response is accepted");
if (accepted?.ok) assertEqual(accepted.source, "server", "accepted source is server");

const rejected = parseDisplayNameServerResponse({ ok: false, reason: "not_allowed" }, 400, "Nope");
assertEqual(rejected?.ok, false, "server rejection is kept");
if (rejected && !rejected.ok) assertEqual(rejected.reason, "not_allowed", "server not_allowed maps");

const taken = parseDisplayNameServerResponse({ valid: false, code: "taken_in_room" }, 409, "Ada");
assertEqual(taken?.ok, false, "taken in room is a rejection");
if (taken && !taken.ok) assertEqual(taken.reason, "taken_in_room", "taken_in_room maps");

const tooShortServer = parseDisplayNameServerResponse({ reason: "too_short" }, 400, "Al");
if (tooShortServer && !tooShortServer.ok) assertEqual(tooShortServer.reason, "too_short", "server too_short maps");

const tooLongServer = parseDisplayNameServerResponse({ error: "too_long" }, 400, "A".repeat(17));
if (tooLongServer && !tooLongServer.ok) assertEqual(tooLongServer.reason, "too_long", "server too_long maps");

const invalidServer = parseDisplayNameServerResponse({ reason: "invalid_chars" }, 400, "Ada@");
if (invalidServer && !invalidServer.ok) assertEqual(invalidServer.reason, "invalid_chars", "server invalid_chars maps");

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

async function testServerValidation() {
  const calls: { url: string; body: string }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), body: String(init?.body ?? "") });
    return jsonResponse(200, { ok: true, displayName: "ServerAda" });
  };
  const serverOk = await validateDisplayName("Ada", {
    httpUrl: "http://localhost:2567",
    fetchImpl,
  });
  assertEqual(serverOk.ok, true, "reachable server can accept a name");
  if (serverOk.ok) {
    assertEqual(serverOk.displayName, "ServerAda", "server normalized name wins");
    assertEqual(serverOk.source, "server", "accepted validation came from the server");
  }
  assertEqual(calls[0]?.url, `http://localhost:2567${DISPLAY_NAME_VALIDATE_PATH}`, "posts to the validate endpoint");
  assertEqual(calls[0]?.body.includes("Ada"), true, "request body includes the name");

  const rejectFetch: typeof fetch = async () => jsonResponse(400, { ok: false, reason: "not_allowed" });
  const serverReject = await validateDisplayName("Ada", {
    httpUrl: "http://localhost:2567",
    fetchImpl: rejectFetch,
  });
  assertEqual(serverReject.ok, false, "server can reject a locally valid name");
  if (!serverReject.ok) {
    assertEqual(serverReject.reason, "not_allowed", "server rejection reason is preserved");
    assertEqual(serverReject.source, "server", "rejection came from the server");
  }

  const downFetch: typeof fetch = async () => {
    throw new Error("network down");
  };
  const fallback = await validateDisplayName("Ada", {
    httpUrl: "http://localhost:2567",
    fetchImpl: downFetch,
  });
  assertEqual(fallback.ok, true, "unreachable server falls back to local rules");
  if (fallback.ok) assertEqual(fallback.source, "local", "fallback source is local");

  const localReject = await validateDisplayName("Al", {
    httpUrl: "http://localhost:2567",
    fetchImpl: downFetch,
  });
  assertEqual(localReject.ok, false, "fallback still rejects short names");
  if (!localReject.ok) assertEqual(localReject.reason, "too_short", "fallback keeps the local reason");

  const missingUrl = await validateDisplayName("Ada!", { httpUrl: null });
  assertEqual(missingUrl.ok, true, "missing server URL uses local validation");

  const notFound: typeof fetch = async () => jsonResponse(404, { error: "not found" });
  const missingEndpoint = await validateDisplayName("Ada", {
    httpUrl: "http://localhost:2567",
    fetchImpl: notFound,
  });
  assertEqual(missingEndpoint.ok, true, "missing validate endpoint falls back locally");

  const takenLocal = await validateDisplayName("Ada", {
    httpUrl: null,
    takenNames: ["ada"],
  });
  assertEqual(takenLocal.ok, false, "taken names are rejected locally when provided");
  if (!takenLocal.ok) assertEqual(takenLocal.reason, "taken_in_room", "taken_in_room local reason");
}

type Call = { table: string; action: string; payload?: unknown };

function fakeClient(row: Record<string, unknown>): { client: OnlineHubClient; calls: Call[] } {
  const calls: Call[] = [];
  const client: OnlineHubClient = {
    from(table: string) {
      const chain = {} as OnlineHubFilter;
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.neq = () => chain;
      chain.in = () => chain;
      chain.or = () => chain;
      chain.ilike = () => chain;
      chain.limit = () => chain;
      chain.maybeSingle = async () => ({ data: row, error: null });
      chain.then = (onfulfilled, onrejected) => Promise.resolve({ data: row, error: null }).then(onfulfilled, onrejected);
      return {
        select: () => chain,
        insert: (values) => {
          calls.push({ table, action: "insert", payload: values });
          return chain;
        },
        update: (values) => {
          calls.push({ table, action: "update", payload: values });
          return chain;
        },
        delete: () => chain,
      };
    },
  };
  return { client, calls };
}

async function testSave() {
  const savedAt = new Date("2026-12-20T12:00:00.000Z");
  const fake = fakeClient({
    user_id: "user-1",
    display_name: "Ada",
    avatar_color: "#FACC15",
    status: "online",
    display_name_confirmed: true,
    display_name_updated_at: savedAt.toISOString(),
  });
  const saved = await saveOwnDisplayName(fake.client, "user-1", "Ada", savedAt);
  assertEqual(saved.display_name, "Ada", "saved profile keeps the new name");
  assertEqual(saved.display_name_confirmed, true, "saving confirms the display name");
  const update = fake.calls.find((call) => call.action === "update");
  const payload = update?.payload as Record<string, unknown>;
  assertEqual(payload.display_name, "Ada", "update writes display_name");
  assertEqual(payload.display_name_confirmed, true, "update writes display_name_confirmed");
  assertEqual(payload.display_name_updated_at, savedAt.toISOString(), "update writes display_name_updated_at");
}

void Promise.all([testServerValidation(), testSave()]).then(() => {
  console.log("displayName.test.ts passed");
});
