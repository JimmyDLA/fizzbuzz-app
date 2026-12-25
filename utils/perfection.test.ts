import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  perfectionControlsLocked,
  perfectionFinishedLabel,
  perfectionPlayerFinished,
} from "./perfection";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

/** Perfection 2v2 both-finish lock. Run via `npm test`. */
export function runPerfectionTests(): void {
  assertEqual(
    perfectionPlayerFinished({ playerId: "a", matchedCount: 16 }),
    true,
    "16/16 marks that board done",
  );
  assertEqual(
    perfectionPlayerFinished({ playerId: "b", matchedCount: 9, finishedPlayerIds: ["a"] }),
    false,
    "the teammate is not done just because the other board finished",
  );
  assertEqual(
    perfectionPlayerFinished({ playerId: "a", matchedCount: 4, finishedPlayerIds: ["a"] }),
    true,
    "finishedPlayerIds marks that player done",
  );

  assertEqual(
    perfectionControlsLocked({
      mode: "2v2",
      playerId: "b",
      matchedCount: 9,
      gameFinished: true,
      finishedPlayerIds: ["a"],
    }),
    false,
    "2v2 teammate keeps placing after the other board finishes",
  );
  assertEqual(
    perfectionControlsLocked({
      mode: "2v2",
      playerId: "a",
      matchedCount: 16,
    }),
    true,
    "the finished 2v2 board stops",
  );
  assertEqual(
    perfectionControlsLocked({
      mode: "2v2",
      playerId: "b",
      matchedCount: 4,
      matchFinished: true,
    }),
    true,
    "2v2 placing stops when the match ends",
  );
  assertEqual(
    perfectionControlsLocked({
      mode: "2v2",
      playerId: "b",
      matchedCount: 4,
      gameFinished: true,
      timeoutWinners: ["c", "d"],
    }),
    true,
    "2v2 placing stops on timeout",
  );
  assertEqual(
    perfectionControlsLocked({
      mode: "BR",
      playerId: "b",
      matchedCount: 4,
      gameFinished: true,
    }),
    true,
    "BR still stops every board when the first player finishes",
  );
  assertEqual(
    perfectionControlsLocked({
      mode: "BR",
      playerId: "b",
      matchedCount: 4,
      gameFinished: false,
    }),
    false,
    "BR placing stays open while the match is live",
  );

  assertEqual(
    perfectionFinishedLabel({ mode: "2v2", playerDone: true, matchOver: false }),
    "FINISHED",
    "2v2 finished player sees a finished state while the round continues",
  );
  assertEqual(
    perfectionFinishedLabel({ mode: "BR", playerDone: true, matchOver: false }),
    "PERFECT!",
    "BR finished player keeps the perfect label",
  );
  assertEqual(
    perfectionFinishedLabel({ mode: "2v2", playerDone: false }),
    null,
    "an unfinished board has no finished label",
  );

  const uiSource = readRepo("components/games/PerfectionUI.tsx");
  assert(uiSource.includes("perfectionControlsLocked"), "Perfection uses the both-finish lock helper");
  assert(uiSource.includes("finishedPlayerIds"), "Perfection reads finishedPlayerIds");
  assert(uiSource.includes("perfectionFinishedLabel"), "Perfection shows a finished state");
}

runPerfectionTests();
