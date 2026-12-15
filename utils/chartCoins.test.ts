import {
  NORMAL_WIN_POINTS,
  chartCoinCount,
  chartCoinNetsFromPayout,
  coinDropSchedule,
} from "./chartCoins";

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

/** Chart coin counts for betting and normal rounds. Run with `npx tsx utils/chartCoins.test.ts`. */
export function runChartCoinTests(): void {
  assertEqual(NORMAL_WIN_POINTS, 3, "a normal win is still +3");

  assertEqual(
    chartCoinCount({ playerId: "eva", isWinner: true }, null),
    3,
    "normal winner drops 3 coins",
  );
  assertEqual(
    chartCoinCount({ playerId: "jim", isWinner: false }, null),
    0,
    "normal loser drops no coins",
  );

  // Two players, stake 3 each, pot 6. Winner is paid 4 (net +1). Loser is paid 2 (net -1).
  const headsUp = chartCoinNetsFromPayout([
    { playerId: "eva", wager: 3, payout: 4, net: 1 },
    { playerId: "jim", wager: 3, payout: 2, net: -1 },
  ]);
  assertDeepEqual(headsUp, { eva: 1, jim: -1 }, "remembered delta is net, not the gross payout");
  assertEqual(
    chartCoinCount({ playerId: "eva", isWinner: true }, headsUp),
    1,
    "betting winner drops the net, not +3 and not the payout",
  );
  assertEqual(
    chartCoinCount({ playerId: "jim", isWinner: false }, headsUp),
    0,
    "betting loser whose score fell gets no coins",
  );

  // Four players. One winner nets +5. A non-winner can still gain. A winner can still fall.
  const table = chartCoinNetsFromPayout([
    { playerId: "a", wager: 3, payout: 8, net: 5 },
    { playerId: "b", wager: 3, payout: 3, net: 0 },
    { playerId: "c", wager: 3, payout: 2, net: -1 },
    { playerId: "d", wager: 0, payout: 2, net: 2 },
  ]);
  assertEqual(
    chartCoinCount({ playerId: "a", isWinner: true }, table),
    5,
    "large net is not doubled with the payout or with +3",
  );
  assertEqual(
    chartCoinCount({ playerId: "b", isWinner: false }, table),
    0,
    "a net of 0 is no coins",
  );
  assertEqual(
    chartCoinCount({ playerId: "c", isWinner: true }, table),
    0,
    "a winner whose net did not rise gets no coins",
  );
  assertEqual(
    chartCoinCount({ playerId: "d", isWinner: false }, table),
    2,
    "a player who gained points gets coins even without a minigame win",
  );
  assertEqual(
    chartCoinCount({ playerId: "ghost", isWinner: true }, table),
    0,
    "a player missing from the payout gets no coins",
  );
  assertEqual(
    chartCoinCount({ playerId: "a", isWinner: true }, {}),
    0,
    "a betting settlement with no positive net does not fall back to +3",
  );

  const refund = chartCoinNetsFromPayout([
    { playerId: "eva", wager: 3, payout: 3, net: 0 },
    { playerId: "", wager: 3, payout: 9, net: 6 },
    { playerId: "jim", payout: 9 },
  ]);
  assertDeepEqual(refund, { eva: 0, jim: 0 }, "blank ids are skipped and a missing net is 0");
  assertEqual(
    chartCoinCount({ playerId: "eva", isWinner: true }, refund),
    0,
    "a refunded stake does not drop coins",
  );

  assertEqual(
    chartCoinCount({ playerId: "eva", isWinner: true }, { eva: 2.9 }),
    2,
    "a fractional net drops whole coins only",
  );
  assertEqual(
    chartCoinCount({ playerId: "eva", isWinner: true }, { eva: Number.NaN }),
    0,
    "a non-finite net drops nothing",
  );

  const three = coinDropSchedule(3);
  assertDeepEqual(
    three.map((step) => step.delayMs),
    [200, 450, 700],
    "three coins still land at 200, 450, and 700 ms",
  );
  assertDeepEqual(
    three.map((step) => step.pointsLeft),
    [2, 1, 0],
    "three coins reveal one point at a time",
  );
  assertDeepEqual(
    three.map((step) => step.playSound),
    [true, false, false],
    "the coin sound still plays on the first landing only",
  );
  assertEqual(coinDropSchedule(0).length, 0, "no gain schedules no coins");
  assertEqual(coinDropSchedule(-4).length, 0, "a loss schedules no coins");
  assertDeepEqual(
    coinDropSchedule(1).map((step) => [step.delayMs, step.pointsLeft, step.playSound]),
    [[200, 0, true]],
    "a one-point gain is a single coin",
  );
  assertEqual(coinDropSchedule(4).length, 4, "four points are four coins");
  assertEqual(coinDropSchedule(4)[3].delayMs, 950, "the fourth coin keeps the same gap");
}

runChartCoinTests();
