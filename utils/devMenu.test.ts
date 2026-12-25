import {
  DEV_AWARD_CARD,
  DEV_FORCE_BETTING,
  DEV_FORCE_BETTING_RESULT,
  DEV_START_WHEEL,
  classifyDevCommandResult,
  devAwardCardMessage,
  devAwardLandedMessage,
  devCardLanded,
  devCommandNotSentMessage,
  devForceBettingNotice,
  devForceBettingResultMessage,
  devMenuModeOptions,
  devMenuRoster,
  devStartWheelMessage,
  devToolsIgnoredMessage,
  resolveDevMenuMode,
  publishDevCommandNotice,
  readCardList,
  readDevForceBettingStatus,
  subscribeDevCommandNotice,
} from "./devMenu";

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

/** DEV MODE payloads and the silent-server warning. Run via `npm test`. */
export function runDevMenuTests(): void {
  assertDeepEqual(
    devStartWheelMessage("BR", "Tapping Race", ["host", "guest"]),
    { type: "BR", category: "Tapping Race", selectedPlayers: ["host", "guest"] },
    "force start payload",
  );
  assertDeepEqual(
    devMenuModeOptions(4, "Tapping Race"),
    ["2v2", "BR"],
    "DEV MODE offers 2v2 at exactly 4 players for a 2v2 game",
  );
  assertDeepEqual(
    devMenuModeOptions(4, "Screen Painting"),
    ["2v2", "BR"],
    "DEV MODE offers Screen Painting 2v2 with 4 players",
  );
  assertDeepEqual(
    devMenuModeOptions(4, "Simon Says"),
    ["2v2", "BR"],
    "DEV MODE offers Simon Says 2v2 with 4 players",
  );
  assertDeepEqual(
    devMenuModeOptions(4, "Hot Potato"),
    ["BR"],
    "DEV MODE keeps Hot Potato on BR",
  );
  assertDeepEqual(
    devMenuModeOptions(4, "Perfection"),
    ["2v2", "BR"],
    "DEV MODE offers Perfection 2v2 with 4 players",
  );
  assertDeepEqual(devMenuModeOptions(3, "Tapping Race"), ["BR"], "3 players are BR only");
  assertDeepEqual(devMenuModeOptions(5, "Lumber Cut"), ["BR"], "5 players are BR only");
  assertEqual(
    resolveDevMenuMode("2v2", 4, "Screen Painting"),
    "2v2",
    "DEV MODE keeps Screen Painting 2v2 when it is legal",
  );
  assertEqual(
    resolveDevMenuMode("2v2", 4, "Hot Potato"),
    "BR",
    "DEV MODE coerces Hot Potato 2v2 to BR",
  );
  assertEqual(
    resolveDevMenuMode("2v2", 4, "Perfection"),
    "2v2",
    "DEV MODE keeps Perfection 2v2 when it is legal",
  );
  assertDeepEqual(
    devMenuRoster([
      { id: "host" },
      { id: "guest", isConnected: false },
      { id: "ada", isConnected: true },
    ]),
    ["host", "ada"],
    "DEV MODE seats every connected player",
  );
  assertDeepEqual(
    devAwardCardMessage("guest", "DOUBLE POINTS"),
    { targetPlayerId: "guest", cardId: "DOUBLE POINTS" },
    "award payload",
  );
  assertEqual(DEV_START_WHEEL, "dev_start_wheel", "wheel message name");
  assertEqual(DEV_AWARD_CARD, "dev_award_card", "card message name");
  assertEqual(DEV_FORCE_BETTING, "dev_force_betting", "betting message name");
  assertEqual(DEV_FORCE_BETTING_RESULT, "dev_force_betting_result", "betting result name");

  const ignored = devToolsIgnoredMessage(DEV_START_WHEEL);
  assertEqual(ignored.includes("ALLOW_DEV_TOOLS=1"), true, "names the flag");
  assertEqual(ignored.includes("NODE_ENV"), true, "names NODE_ENV");
  assertEqual(ignored.includes("npm start"), true, "names the default script");

  assertEqual(
    classifyDevCommandResult({
      command: DEV_START_WHEEL,
      phase: "wheel",
      rejection: null,
      cardLanded: false,
    }),
    null,
    "a wheel means the force landed",
  );
  assertEqual(
    classifyDevCommandResult({
      command: DEV_START_WHEEL,
      phase: "chart",
      rejection: "At least 2 players are required to start.",
      cardLanded: false,
    }),
    "At least 2 players are required to start.",
    "a server rejection is shown as sent",
  );
  const silentWheel = classifyDevCommandResult({
    command: DEV_START_WHEEL,
    phase: "chart",
    rejection: null,
    cardLanded: false,
  });
  assertEqual(silentWheel, devToolsIgnoredMessage(DEV_START_WHEEL), "a silent wheel is the gate");

  assertEqual(
    classifyDevCommandResult({
      command: DEV_AWARD_CARD,
      phase: "chart",
      rejection: null,
      cardLanded: true,
    }),
    null,
    "a card that arrived is success",
  );
  assertEqual(
    classifyDevCommandResult({
      command: DEV_AWARD_CARD,
      phase: "chart",
      rejection: "   ",
      cardLanded: false,
    }),
    devToolsIgnoredMessage(DEV_AWARD_CARD),
    "blank rejection still means the gate",
  );

  assertEqual(readDevForceBettingStatus({ status: "queued" }), "queued", "queued status");
  assertEqual(
    readDevForceBettingStatus({ status: "already_betting", extra: true }),
    "already_betting",
    "already_betting status",
  );
  assertEqual(readDevForceBettingStatus({ status: "nope" }), null, "unknown status");
  assertEqual(readDevForceBettingStatus({ status: " queued " }), null, "status is exact");
  assertEqual(readDevForceBettingStatus(null), null, "missing payload");
  assertEqual(readDevForceBettingStatus("queued"), null, "a bare string is not the payload");
  assertEqual(readDevForceBettingStatus({}), null, "empty payload");

  assertEqual(
    devForceBettingResultMessage("queued"),
    "Next round will be a betting round.",
    "queued copy",
  );
  assertEqual(
    devForceBettingResultMessage("already_betting"),
    "Next round is already a betting round.",
    "already betting copy",
  );
  assertDeepEqual(
    devForceBettingNotice("queued"),
    {
      command: DEV_FORCE_BETTING,
      ok: true,
      message: "Next round will be a betting round.",
    },
    "queued notice",
  );
  assertDeepEqual(
    devForceBettingNotice("already_betting"),
    {
      command: DEV_FORCE_BETTING,
      ok: true,
      message: "Next round is already a betting round.",
    },
    "already betting notice",
  );

  const silentBetting = classifyDevCommandResult({
    command: DEV_FORCE_BETTING,
    phase: "chart",
    rejection: null,
    cardLanded: false,
  });
  assertEqual(
    silentBetting,
    devToolsIgnoredMessage(DEV_FORCE_BETTING),
    "a silent force-betting is the gate",
  );
  assertEqual(silentBetting?.includes("ALLOW_DEV_TOOLS=1"), true, "betting gate names the flag");
  assertEqual(silentBetting?.includes("NODE_ENV"), true, "betting gate names NODE_ENV");
  assertEqual(silentBetting?.includes("npm start"), true, "betting gate names the default script");
  assertEqual(silentBetting?.includes(DEV_FORCE_BETTING), true, "betting gate names the command");
  assertEqual(
    silentBetting?.includes("dev_start_wheel also has to be sent during chart."),
    false,
    "betting gate does not borrow the wheel rule",
  );
  assertEqual(
    silentBetting?.includes("A queued or already_betting reply is the only acknowledgement."),
    true,
    "betting gate names the only reply",
  );
  assertEqual(
    classifyDevCommandResult({
      command: DEV_FORCE_BETTING,
      phase: "playing",
      rejection: "At least 2 players are required to start.",
      cardLanded: true,
    }),
    "At least 2 players are required to start.",
    "a server rejection still wins for betting",
  );
  assertEqual(
    classifyDevCommandResult({
      command: DEV_FORCE_BETTING,
      phase: "chart",
      rejection: "   ",
      cardLanded: true,
      forceBettingStatus: null,
    }),
    devToolsIgnoredMessage(DEV_FORCE_BETTING),
    "a card landing is not a betting acknowledgement",
  );
  assertEqual(
    classifyDevCommandResult({
      command: DEV_FORCE_BETTING,
      phase: "chart",
      rejection: "ignored",
      cardLanded: false,
      forceBettingStatus: "queued",
    }),
    null,
    "queued means the command landed",
  );
  assertEqual(
    classifyDevCommandResult({
      command: DEV_FORCE_BETTING,
      phase: "wheel",
      rejection: null,
      cardLanded: false,
      forceBettingStatus: "already_betting",
    }),
    null,
    "already_betting means the command landed",
  );
  assertEqual(
    devCommandNotSentMessage(DEV_FORCE_BETTING),
    "dev_force_betting was not sent. This client is not in a room.",
    "missing room copy for betting",
  );

  assertEqual(devCardLanded([], ["TURBO"], "TURBO"), true, "first card lands");
  assertEqual(devCardLanded(["TURBO"], ["TURBO", "SHIELD"], "SHIELD"), true, "second card lands");
  assertEqual(devCardLanded(["TURBO"], ["TURBO"], "TURBO"), false, "same hand is not a new card");
  assertEqual(devCardLanded(["TURBO", "SHIELD"], ["TURBO"], "SHIELD"), false, "a discard is not an award");
  assertEqual(devAwardLandedMessage("TURBO", "Ada"), "Awarded TURBO to Ada.", "success copy");
  assertEqual(
    devCommandNotSentMessage(DEV_AWARD_CARD),
    "dev_award_card was not sent. This client is not in a room.",
    "missing room copy",
  );

  assertDeepEqual(readCardList(["TURBO"]), ["TURBO"], "array cards");
  assertDeepEqual(
    readCardList({ toArray: () => ["SHIELD", "RESPIN"] }),
    ["SHIELD", "RESPIN"],
    "schema cards",
  );
  assertDeepEqual(readCardList(null), [], "missing cards");

  const seen: Array<string | null> = [];
  const unsubscribe = subscribeDevCommandNotice((notice) => {
    seen.push(notice ? notice.message : null);
  });
  publishDevCommandNotice({
    command: DEV_AWARD_CARD,
    ok: false,
    message: "ignored",
  });
  publishDevCommandNotice(null);
  unsubscribe();
  publishDevCommandNotice({
    command: DEV_START_WHEEL,
    ok: true,
    message: "later",
  });
  assertDeepEqual(seen, ["ignored", null], "unsubscribe stops notices");
}

runDevMenuTests();
