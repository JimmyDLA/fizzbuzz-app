import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screenPaintControlsLocked, screenPaintPlayerFinished } from "./screenPainting";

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

/** Screen Painting 2v2 both-finish lock. Run via `npm test`. */
export function runScreenPaintingTests(): void {
  assertEqual(
    screenPaintPlayerFinished({ playerId: "a", localFinished: true }),
    true,
    "a local finish marks that painter done",
  );
  assertEqual(
    screenPaintPlayerFinished({ playerId: "b", finishedPlayerIds: ["a"] }),
    false,
    "the teammate is not done just because the other canvas finished",
  );

  assertEqual(
    screenPaintControlsLocked({
      mode: "2v2",
      playerId: "b",
      localFinished: false,
      coverage: 60,
      gameFinished: true,
      finishedPlayerIds: ["a"],
    }),
    false,
    "2v2 teammate keeps painting after the other canvas finishes",
  );
  assertEqual(
    screenPaintControlsLocked({
      mode: "2v2",
      playerId: "a",
      localFinished: true,
      coverage: 100,
    }),
    true,
    "the finished 2v2 painter stops",
  );
  assertEqual(
    screenPaintControlsLocked({
      mode: "2v2",
      playerId: "b",
      coverage: 40,
      matchFinished: true,
    }),
    true,
    "2v2 painting stops when the match ends",
  );
  assertEqual(
    screenPaintControlsLocked({
      mode: "2v2",
      playerId: "b",
      coverage: 40,
      gameFinished: true,
      timeoutWinners: ["c", "d"],
    }),
    true,
    "2v2 painting stops on timeout",
  );
  assertEqual(
    screenPaintControlsLocked({
      mode: "BR",
      playerId: "b",
      coverage: 40,
      gameFinished: true,
    }),
    true,
    "BR still stops every painter when the first canvas finishes",
  );

  const uiSource = readRepo("components/games/ScreenPaintingUI.tsx");
  assert(uiSource.includes("screenPaintControlsLocked"), "Screen Painting uses the both-finish lock helper");
}

runScreenPaintingTests();
