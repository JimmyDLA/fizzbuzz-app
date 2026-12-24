import {
  navigationTarget,
  pathnameMatchesScreen,
  screenForSeat,
  seatRole,
  wheelActionSlot,
  type SeatRole,
  type WheelActionSlot,
} from "./matchRoute";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

const PARTY = ["ada", "bea", "cal", "dee"] as const;

/** A landed wheel, then the replacement spin the server commits in `wheel`. */
function respin(
  playerId: string,
  before: readonly string[],
  after: readonly string[],
): {
  beforeRole: SeatRole;
  afterRole: SeatRole;
  wheelBefore: ReturnType<typeof screenForSeat>;
  wheelAfter: ReturnType<typeof screenForSeat>;
  countdownAfter: ReturnType<typeof screenForSeat>;
  moveDuringWheel: ReturnType<typeof navigationTarget>;
  moveAtCountdown: ReturnType<typeof navigationTarget>;
  slots: WheelActionSlot[];
} {
  const beforeRole = seatRole(playerId, before);
  const afterRole = seatRole(playerId, after);
  return {
    beforeRole,
    afterRole,
    wheelBefore: screenForSeat("wheel", beforeRole),
    wheelAfter: screenForSeat("wheel", afterRole),
    countdownAfter: screenForSeat("countdown", afterRole),
    moveDuringWheel: navigationTarget("/chart", "wheel", afterRole),
    moveAtCountdown: navigationTarget("/chart", "countdown", afterRole),
    // Landed control, the respin animation, then the new landed control.
    slots: [
      wheelActionSlot(false, beforeRole === "playing"),
      wheelActionSlot(true, afterRole === "playing"),
      wheelActionSlot(false, afterRole === "playing"),
    ],
  };
}

/**
 * Roster changes from a respin, including a spin that changes nothing.
 * Run via `npm test`.
 */
export function runMatchRouteTests(): void {
  assertEqual(seatRole(undefined, ["ada"]), "sitting-out", "missing id sits out");
  assertEqual(seatRole("ada", ["ada", "bea"]), "playing", "listed player plays");
  assertEqual(seatRole("cal", ["ada", "bea"]), "sitting-out", "unlisted player sits out");

  assertEqual(pathnameMatchesScreen("/chart", "/chart"), true, "chart path");
  assertEqual(pathnameMatchesScreen("/chart/", "/chart"), true, "trailing slash");
  assertEqual(pathnameMatchesScreen("/chart?x=1", "/chart"), true, "query ignored");
  assertEqual(pathnameMatchesScreen("/game", "/chart"), false, "game is not chart");
  assertEqual(pathnameMatchesScreen("", "/chart"), false, "empty path");
  assertEqual(pathnameMatchesScreen(undefined, "/chart"), false, "missing path");

  // Server startWheelPhase keeps phase at wheel and replaces selectedPlayers.
  // Countdown is a later step, after the new roster has readied up.
  const partialRoster = ["ada", "bea"];
  const twoVsTwo = [...PARTY];
  const otherPartial = ["ada", "cal"];

  const sitOutToPlaying = respin("cal", partialRoster, twoVsTwo);
  assertEqual(sitOutToPlaying.beforeRole, "sitting-out", "cal was sitting out");
  assertEqual(sitOutToPlaying.afterRole, "playing", "2v2 pulls cal in");
  assertEqual(sitOutToPlaying.wheelBefore, "/chart", "sit-out watches the wheel on the chart");
  assertEqual(sitOutToPlaying.wheelAfter, "/chart", "becoming a player stays on the chart during the respin");
  assertEqual(sitOutToPlaying.moveDuringWheel, null, "respin does not route a player off the chart");
  assertEqual(sitOutToPlaying.countdownAfter, "/game", "the new player enters the round at countdown");
  assertEqual(sitOutToPlaying.moveAtCountdown, "/game", "chart sends the new player to the game");
  assertEqual(sitOutToPlaying.slots[0], "dismiss", "sit-out control before the respin");
  assertEqual(sitOutToPlaying.slots[1], "spinning", "respin shows the spinning label");
  assertEqual(sitOutToPlaying.slots[2], "ready", "they ready up after the new spin lands");
  assertEqual(sitOutToPlaying.slots[0] === sitOutToPlaying.slots[1], false, "dismiss and spinning are different slots");

  const playingToSitOut = respin("cal", twoVsTwo, partialRoster);
  assertEqual(playingToSitOut.beforeRole, "playing", "cal was in the 2v2");
  assertEqual(playingToSitOut.afterRole, "sitting-out", "a partial roster sits cal out");
  assertEqual(playingToSitOut.wheelAfter, "/chart", "a player who will sit out stays on the chart");
  assertEqual(playingToSitOut.moveDuringWheel, null, "leaving the roster does not navigate during the wheel");
  assertEqual(playingToSitOut.countdownAfter, "/chart", "they watch the round from the chart");
  assertEqual(playingToSitOut.moveAtCountdown, null, "already on the chart when the round starts");
  assertEqual(
    navigationTarget("/game", "wheel", "sitting-out"),
    "/chart",
    "a game screen still showing at the wheel returns to the chart",
  );
  assertEqual(playingToSitOut.slots[0], "ready", "they had the ready row");
  assertEqual(playingToSitOut.slots[1], "spinning", "the respin replaces that row with the spinning label");
  assertEqual(playingToSitOut.slots[2], "dismiss", "after it lands they are sitting out");
  assertEqual(playingToSitOut.slots[0] === playingToSitOut.slots[1], false, "ready and spinning are different slots");

  const sitOutToSitOut = respin("dee", partialRoster, otherPartial);
  assertEqual(sitOutToSitOut.beforeRole, "sitting-out", "dee sat out the first partial roster");
  assertEqual(sitOutToSitOut.afterRole, "sitting-out", "dee sits out the replacement roster");
  assertEqual(sitOutToSitOut.wheelBefore, sitOutToSitOut.wheelAfter, "the chart screen does not change");
  assertEqual(sitOutToSitOut.moveDuringWheel, null, "no route change while the wheel respins");
  assertEqual(sitOutToSitOut.countdownAfter, "/chart", "still the spectator screen");
  assertEqual(sitOutToSitOut.moveAtCountdown, null, "countdown does not move a player who stays out");
  assertEqual(sitOutToSitOut.slots.join(","), "dismiss,spinning,dismiss", "dismiss, spin, dismiss");

  const playingToPlaying = respin("ada", partialRoster, twoVsTwo);
  assertEqual(playingToPlaying.beforeRole, "playing", "ada was in the partial roster");
  assertEqual(playingToPlaying.afterRole, "playing", "ada is in the 2v2");
  assertEqual(playingToPlaying.wheelAfter, "/chart", "players stay on the chart through the respin");
  assertEqual(playingToPlaying.moveDuringWheel, null, "an unchanged seat does not navigate during the wheel");
  assertEqual(playingToPlaying.countdownAfter, "/game", "they still enter the game at countdown");
  assertEqual(playingToPlaying.moveAtCountdown, "/game", "chart opens the game for them");
  assertEqual(playingToPlaying.slots.join(","), "ready,spinning,ready", "ready, spin, ready");

  const unchanged = respin("ada", partialRoster, partialRoster);
  const unchangedOut = respin("cal", partialRoster, partialRoster);
  assertEqual(unchanged.beforeRole, unchanged.afterRole, "ada's seat is unchanged");
  assertEqual(unchangedOut.beforeRole, unchangedOut.afterRole, "cal's seat is unchanged");
  assertEqual(unchanged.wheelBefore, unchanged.wheelAfter, "same wheel screen");
  assertEqual(unchangedOut.wheelBefore, unchangedOut.wheelAfter, "same spectator screen");
  assertEqual(unchanged.moveDuringWheel, null, "no-change respin does not route a player");
  assertEqual(unchangedOut.moveDuringWheel, null, "no-change respin does not route a spectator");
  assertEqual(
    unchanged.moveAtCountdown,
    navigationTarget("/chart", "countdown", "playing"),
    "countdown routing matches a wheel that never respun",
  );
  assertEqual(
    unchangedOut.moveAtCountdown,
    navigationTarget("/chart", "countdown", "sitting-out"),
    "a spectator still is not sent to the game",
  );
  assertEqual(unchanged.slots.join(","), "ready,spinning,ready", "the spin animation still runs");
  assertEqual(unchangedOut.slots.join(","), "dismiss,spinning,dismiss", "the spectator spin animation still runs");

  assertEqual(screenForSeat("playing", "sitting-out"), "/chart", "in-round spectator");
  assertEqual(screenForSeat("resolution", "playing"), "/game", "in-round player");
  assertEqual(screenForSeat("gameover", "playing"), null, "podium routing stays elsewhere");
  assertEqual(navigationTarget("/game", "chart", "playing"), "/chart", "chart phase leaves the game screen");
  assertEqual(navigationTarget("/chart", "lobby", "sitting-out"), "/lobby", "lobby phase leaves the chart");
  assertEqual(
    navigationTarget("/chart", "lobby", "sitting-out", "online"),
    "/single/matchmaking",
    "online lobby phase returns to matchmaking",
  );
  assertEqual(navigationTarget("/single/matchmaking", "chart", "playing", "online"), "/chart", "online start opens the chart");
  assertEqual(navigationTarget(undefined, "wheel", "playing"), null, "wait until the path is known");

  const slots = new Set<WheelActionSlot>(["spinning", "ready", "dismiss"]);
  assertEqual(slots.size, 3, "each wheel control is its own slot");
  for (const selected of [true, false]) {
    assertEqual(
      wheelActionSlot(true, selected) === wheelActionSlot(false, selected),
      false,
      `spinning does not reuse the landed control (selected=${selected})`,
    );
  }
}

runMatchRouteTests();
