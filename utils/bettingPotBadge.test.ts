/**
 * Betting Pot pill on the Ready Up modal.
 * Run with `npx tsx utils/bettingPotBadge.test.ts`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bettingPotBadge,
  bettingPotBadgeLabel,
  liveBettingPot,
} from "./bettingPotBadge";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

assertEqual(liveBettingPot(12, 6), 12, "live bettingPot wins over the event pot");
assertEqual(liveBettingPot(0, 12), 12, "zero schema pot falls back to bettingRound.pot");
assertEqual(liveBettingPot(undefined, 9), 9, "missing bettingPot falls back to bettingRound.pot");
assertEqual(liveBettingPot(null, 4), 4, "null bettingPot falls back to bettingRound.pot");
assertEqual(liveBettingPot(undefined, undefined), 0, "missing pot and event fall back to 0");
assertEqual(liveBettingPot(0, undefined), 0, "zero schema pot with no event is 0");
assertEqual(liveBettingPot(0, null), 0, "zero schema pot with a null event pot is 0");
assertEqual(liveBettingPot(Number.NaN, 8), 8, "NaN bettingPot falls back to the event pot");
assertEqual(liveBettingPot(7, undefined), 7, "live bettingPot stands without an event");
assertEqual(liveBettingPot(0, 0), 0, "both pots at 0 stay 0");

assertEqual(bettingPotBadgeLabel(12), "BETTING POT 12", "label includes the pot");
assertEqual(bettingPotBadgeLabel(0), "BETTING POT 0", "a zero pot still labels");
assertEqual(bettingPotBadgeLabel(Number.NaN), "BETTING POT 0", "a bad pot labels as 0");

const betting = bettingPotBadge({
  isBettingRound: true,
  bettingPot: 12,
  bettingRoundPot: 6,
});
assertEqual(betting.visible, true, "betting round shows the pot pill");
assertEqual(betting.pot, 12, "betting round uses the live pot");
assertEqual(betting.label, "BETTING POT 12", "betting round label");

const fallback = bettingPotBadge({
  isBettingRound: true,
  bettingPot: 0,
  bettingRoundPot: 15,
});
assertEqual(fallback.visible, true, "fallback pot still shows on a betting round");
assertEqual(fallback.pot, 15, "fallback pot value");
assertEqual(fallback.label, "BETTING POT 15", "fallback pot label");

const empty = bettingPotBadge({
  isBettingRound: true,
  bettingPot: undefined,
  bettingRoundPot: undefined,
});
assertEqual(empty.pot, 0, "betting round with no pot reads 0");
assertEqual(empty.label, "BETTING POT 0", "empty pot label");

const normal = bettingPotBadge({
  isBettingRound: false,
  bettingPot: 12,
  bettingRoundPot: 12,
});
assertEqual(normal.visible, false, "non-betting round hides the pot pill");
assertEqual(normal.label, null, "non-betting round has no pot label");

const chartSource = readFileSync(join(process.cwd(), "app/chart.tsx"), "utf8");
const bettingSource = readFileSync(
  join(process.cwd(), "components/BettingRound.tsx"),
  "utf8",
);
assert(
  chartSource.includes("<BettingPotMark />"),
  "Ready Up modal renders the Betting Pot pill",
);
assert(
  !chartSource.includes("<BettingRoundMark"),
  "Ready Up modal no longer renders the Betting Round pill",
);
assert(
  bettingSource.includes("BETTING POT") || bettingSource.includes("bettingPotBadgeLabel") || bettingSource.includes("badge.label"),
  "Betting Pot pill uses the pot label helper",
);
assert(
  bettingSource.includes("CoinIcon"),
  "Betting Pot pill uses the chart coin icon",
);

console.log("utils/bettingPotBadge.test.ts passed");
