import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  balloonIsPopped,
  balloonPlayerIsWinner,
  balloonPumpLocked,
  balloonWinnerIds,
  parseBalloonGameData,
} from "./balloonInflate";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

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

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

/** Balloon Inflate 2v2 pop, pump, and crown helpers. Run via `npm test`. */
export function runBalloonInflateTests(): void {
  assertDeepEqual(parseBalloonGameData("{"), {}, "invalid gameData is empty");
  assertEqual(parseBalloonGameData('{"size":40}').size, 40, "size is read from gameData");

  assertEqual(
    balloonIsPopped({ playerId: "a", size: 40, poppedPlayerIds: ["a"] }),
    true,
    "poppedPlayerIds marks that balloon done",
  );
  assertEqual(
    balloonIsPopped({ playerId: "b", size: 40, poppedPlayerIds: ["a"] }),
    false,
    "a teammate who has not popped stays in play",
  );
  assertEqual(balloonIsPopped({ playerId: "a", size: 100 }), true, "100% counts as popped");
  assertEqual(balloonIsPopped({ playerId: "a", size: 80, burst: true }), true, "burst flag counts as popped");

  assertEqual(
    balloonPumpLocked({
      mode: "2v2",
      finished: false,
      playerId: "b",
      size: 40,
      poppedPlayerIds: ["a"],
    }),
    false,
    "2v2 teammate keeps pumping after the other balloon pops",
  );
  assertEqual(
    balloonPumpLocked({
      mode: "2v2",
      finished: false,
      playerId: "a",
      size: 100,
      poppedPlayerIds: ["a"],
    }),
    true,
    "the popped 2v2 player cannot keep pumping",
  );
  assertEqual(
    balloonPumpLocked({
      mode: "2v2",
      finished: true,
      playerId: "b",
      size: 40,
      poppedPlayerIds: ["a"],
    }),
    true,
    "2v2 pump locks after the match ends",
  );
  assertEqual(
    balloonPumpLocked({ mode: "BR", finished: true, playerId: "a", size: 40 }),
    true,
    "BR still locks every pump when the match finishes",
  );
  assertEqual(
    balloonPumpLocked({ mode: "BR", finished: false, playerId: "a", size: 40 }),
    false,
    "BR pump stays open while the match is live",
  );

  const teamWinners = balloonWinnerIds({
    mode: "2v2",
    finished: true,
    winnerId: "a",
    teams: [
      {
        teamIndex: 0,
        isWinner: true,
        members: [{ playerId: "a" }, { playerId: "b" }],
      },
      {
        teamIndex: 1,
        isWinner: false,
        members: [{ playerId: "c" }, { playerId: "d" }],
      },
    ],
  });
  assertDeepEqual(teamWinners, ["a", "b"], "2v2 crowns both members of the winning team");
  assertEqual(balloonPlayerIsWinner("b", teamWinners), true, "the teammate who did not pop still gets a crown");
  assertEqual(balloonPlayerIsWinner("c", teamWinners), false, "the losing team is not crowned");

  assertDeepEqual(
    balloonWinnerIds({
      mode: "2v2",
      finished: true,
      winnerId: "a",
      selectedPlayerIds: ["a", "b", "c", "d"],
    }),
    ["a", "b"],
    "2v2 falls back to the selectedPlayers team pair when only winnerId is present",
  );
  assertDeepEqual(
    balloonWinnerIds({
      mode: "2v2",
      finished: true,
      timeoutWinners: ["c", "d"],
    }),
    ["c", "d"],
    "timeoutWinners still crown both 2v2 teammates",
  );
  assertDeepEqual(
    balloonWinnerIds({
      mode: "BR",
      finished: true,
      winnerId: "a",
      timeoutWinners: [],
    }),
    ["a"],
    "BR still crowns the single winnerId",
  );
  assertDeepEqual(
    balloonWinnerIds({
      mode: "BR",
      finished: true,
      timeoutWinners: ["a", "c"],
    }),
    ["a", "c"],
    "BR timeout ties keep every timeout winner",
  );
  assertDeepEqual(
    balloonWinnerIds({ mode: "2v2", finished: false, winnerId: "a" }),
    [],
    "crowns wait until the match is finished",
  );

  const uiSource = readRepo("components/games/BalloonInflateUI.tsx");
  assert(uiSource.includes("balloonPumpLocked"), "Balloon Inflate uses the 2v2 pump lock helper");
  assert(uiSource.includes("balloonIsPopped"), "Balloon Inflate shows popped balloons from poppedPlayerIds");
  assert(uiSource.includes("balloonWinnerIds"), "Balloon Inflate crowns from the team result");
  assert(uiSource.includes("poppedPlayerIds"), "Balloon Inflate reads poppedPlayerIds");
}

runBalloonInflateTests();
