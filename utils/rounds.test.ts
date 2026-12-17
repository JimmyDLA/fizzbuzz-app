import {
  DEFAULT_TOTAL_ROUNDS,
  ROUND_CHOICES,
  coerceRoundChoice,
  stepRoundChoice,
  type RoundChoice,
} from "./rounds";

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

/** One-index steps through the match-length list. Run via `npm test`. */
export function runStepRoundChoiceTests(): void {
  assertDeepEqual(ROUND_CHOICES, [10, 15, 20, 30, 40, 50], "choice list");
  assertEqual(DEFAULT_TOTAL_ROUNDS, 10, "default length");

  for (let index = 0; index < ROUND_CHOICES.length - 1; index += 1) {
    const current = ROUND_CHOICES[index];
    const next = ROUND_CHOICES[index + 1];
    assertEqual(stepRoundChoice(current, 1), next, `up from ${current}`);
  }

  for (let index = ROUND_CHOICES.length - 1; index > 0; index -= 1) {
    const current = ROUND_CHOICES[index];
    const previous = ROUND_CHOICES[index - 1];
    assertEqual(stepRoundChoice(current, -1), previous, `down from ${current}`);
  }

  // Gaps after 20 are 10, so a numeric +5 would leave the list.
  assertEqual(stepRoundChoice(20, 1), 30, "20 steps to 30");
  assertEqual(stepRoundChoice(30, 1), 40, "30 steps to 40");
  assertEqual(stepRoundChoice(40, 1), 50, "40 steps to 50");
  assertEqual(stepRoundChoice(30, -1), 20, "30 steps back to 20");
  assertEqual(stepRoundChoice(50, -1), 40, "50 steps back to 40");

  assertEqual(stepRoundChoice(10, -1), 10, "minimum stays");
  assertEqual(stepRoundChoice(50, 1), 50, "maximum stays");
  assertEqual(stepRoundChoice(DEFAULT_TOTAL_ROUNDS, 1), 15, "default steps up");

  let cursor: RoundChoice = ROUND_CHOICES[0];
  const walked: RoundChoice[] = [cursor];
  for (;;) {
    const next = stepRoundChoice(cursor, 1);
    if (next === cursor) break;
    cursor = next;
    walked.push(cursor);
  }
  assertDeepEqual(walked, [...ROUND_CHOICES], "walking up visits each choice once");

  const back: RoundChoice[] = [cursor];
  for (;;) {
    const next = stepRoundChoice(cursor, -1);
    if (next === cursor) break;
    cursor = next;
    back.push(cursor);
  }
  assertDeepEqual(back, [...ROUND_CHOICES].reverse(), "walking down reverses the list");

  // The stepper shows coerceRoundChoice, then moves one index from that.
  assertEqual(coerceRoundChoice(12), 10, "invalid display falls back to 10");
  assertEqual(stepRoundChoice(12, 1), 15, "invalid value steps up from the fallback");
  assertEqual(stepRoundChoice(12, -1), 10, "invalid value cannot step below the fallback");
  assertEqual(stepRoundChoice(Number.NaN, 1), 15, "NaN steps up from the fallback");
  assertEqual(stepRoundChoice(Number.POSITIVE_INFINITY, -1), 10, "infinity stays at the fallback");
  assertEqual(stepRoundChoice(25, 1), 15, "25 is not a choice, so it falls back then steps");
  assertEqual(stepRoundChoice(0, 1), 15, "zero falls back then steps");
  assertEqual(stepRoundChoice(50.5, -1), 10, "fraction falls back then steps");

  for (const choice of ROUND_CHOICES) {
    const up = stepRoundChoice(choice, 1);
    const down = stepRoundChoice(choice, -1);
    if (!(ROUND_CHOICES as readonly number[]).includes(up)) {
      throw new Error(`up from ${choice} left the list: ${up}`);
    }
    if (!(ROUND_CHOICES as readonly number[]).includes(down)) {
      throw new Error(`down from ${choice} left the list: ${down}`);
    }
  }
}

runStepRoundChoiceTests();
