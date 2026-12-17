import {
  NORMAL_WIN_POINTS,
  chartCoinCount,
  chartCoinDropAction,
  chartCoinNetsFromPayout,
  coinDropSchedule,
  planChartCoinDrop,
  type ChartCoinDropInput,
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

const SEATS = [{ playerId: "eva" }, { playerId: "max" }, { playerId: "jim" }];

function dropInput(partial: Partial<ChartCoinDropInput>): ChartCoinDropInput {
  return {
    phase: "chart",
    bettingOnScreen: false,
    scorePopBlocked: false,
    chartCoinNets: null,
    lastWinners: ["eva"],
    players: SEATS,
    celebratedKey: "",
    ...partial,
  };
}

/**
 * When the drop starts. Run with `npx tsx utils/chartCoins.test.ts`.
 * Eva won the round that just finished. Max and Jim gained nothing.
 */
export function runChartCoinDropTriggerTests(): void {
  const normal = planChartCoinDrop(dropInput({}));
  assertEqual(normal.shouldPlay, true, "a normal round starts the drop once");
  assertDeepEqual(
    normal.coinsByPlayerId,
    { eva: NORMAL_WIN_POINTS, max: 0, jim: 0 },
    "a normal win is +3 and the other seats are +0",
  );
  assertEqual(normal.celebratedKey, "eva", "a normal drop is remembered by its winners");

  // Round 10 is already flagged as betting when the chart for round 9's points appears.
  const beforeBetting = planChartCoinDrop(dropInput({ bettingOnScreen: true }));
  assertEqual(
    beforeBetting.shouldPlay,
    true,
    "the chart before a betting round still starts the drop",
  );
  assertDeepEqual(
    beforeBetting.coinsByPlayerId,
    normal.coinsByPlayerId,
    "the gain before a betting round matches a normal round",
  );
  assertEqual(
    beforeBetting.celebratedKey,
    normal.celebratedKey,
    "the betting banner is not part of the drop signature",
  );
  assertEqual(beforeBetting.coinsByPlayerId.max, 0, "Max gained nothing and drops no coins");
  assertEqual(beforeBetting.coinsByPlayerId.jim, 0, "Jim gained nothing and drops no coins");

  const duplicate = planChartCoinDrop(
    dropInput({
      bettingOnScreen: true,
      celebratedKey: beforeBetting.celebratedKey,
      lastWinners: ["eva"],
    }),
  );
  assertEqual(duplicate.shouldPlay, false, "a duplicate state patch does not start a second drop");
  assertDeepEqual(
    duplicate.coinsByPlayerId,
    beforeBetting.coinsByPlayerId,
    "a duplicate patch still describes the same gain",
  );
  assertEqual(
    chartCoinDropAction("chart", duplicate.shouldPlay, true),
    "keep",
    "a duplicate patch leaves the in-flight drop running",
  );
  assertEqual(
    chartCoinDropAction("chart", beforeBetting.shouldPlay, false),
    "start",
    "the first chart snapshot starts the drop",
  );
  assertEqual(
    chartCoinDropAction("chart", true, true),
    "keep",
    "a second start is not stacked on a timer that is already running",
  );

  const bettingPatch = planChartCoinDrop(
    dropInput({
      bettingOnScreen: true,
      celebratedKey: normal.celebratedKey,
    }),
  );
  assertEqual(
    bettingPatch.shouldPlay,
    false,
    "a betting-round state patch does not replay the drop",
  );

  const payout = planChartCoinDrop(
    dropInput({
      bettingOnScreen: false,
      scorePopBlocked: true,
      chartCoinNets: { eva: 1, max: 0, jim: -1 },
      lastWinners: ["eva"],
    }),
  );
  assertEqual(payout.shouldPlay, true, "a betting payout starts one drop");
  assertDeepEqual(
    payout.coinsByPlayerId,
    { eva: 1, max: 0, jim: 0 },
    "the payout drop is the net, not +3, and +0 or a loss drops nothing",
  );
  assertEqual(
    payout.celebratedKey.startsWith("bet:"),
    true,
    "a payout is a different drop from the win that preceded the betting round",
  );
  const payoutAgain = planChartCoinDrop(
    dropInput({
      bettingOnScreen: false,
      scorePopBlocked: true,
      chartCoinNets: { eva: 1, max: 0, jim: -1 },
      lastWinners: ["eva"],
      celebratedKey: payout.celebratedKey,
    }),
  );
  assertEqual(payoutAgain.shouldPlay, false, "the payout drop does not play twice");
  assertEqual(
    chartCoinDropAction("wheel", false, true),
    "reset",
    "leaving the chart cancels a drop that has not landed",
  );

  const left = planChartCoinDrop(
    dropInput({ phase: "wheel", celebratedKey: normal.celebratedKey }),
  );
  assertEqual(left.shouldPlay, false, "the wheel does not start a chart drop");
  assertEqual(left.celebratedKey, "", "leaving the chart forgets the drop");
  const nextNormal = planChartCoinDrop(dropInput({ celebratedKey: left.celebratedKey }));
  assertEqual(nextNormal.shouldPlay, true, "the next normal chart still plays once");

  const blocked = planChartCoinDrop(
    dropInput({ scorePopBlocked: true, chartCoinNets: null }),
  );
  assertEqual(blocked.shouldPlay, false, "a blocked chart does not fall back to +3");
  assertEqual(blocked.coinsByPlayerId.eva, 0, "a blocked winner drops nothing without a payout net");
}

runChartCoinTests();
runChartCoinDropTriggerTests();
