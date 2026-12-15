import type { BettingPayoutEvent, BettingPayoutView } from "../store/lobbySlice";
import { resultPayoutLabel, type ResultPayoutSource } from "./betting";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function seat(id: string, name: string, payout: number, wager = 3, rank = 1) {
  return {
    id,
    name,
    betWager: wager,
    betPayout: payout,
    betNet: payout - wager,
    betRank: rank,
  };
}

function row(
  id: string,
  name: string,
  payout: number,
  wager = 3,
  rank = 1,
): BettingPayoutView {
  return {
    playerId: id,
    name,
    wager,
    payout,
    net: payout - wager,
    rank,
  };
}

function broadcast(payouts: BettingPayoutView[], pot = 6): BettingPayoutEvent {
  return {
    roundCount: 7,
    pot,
    refunded: false,
    reason: "payout",
    payouts,
  };
}

function source(overrides: Partial<ResultPayoutSource> = {}): ResultPayoutSource {
  return {
    isBettingRound: true,
    phase: "resolution",
    bettingPot: 6,
    bettingRefunded: false,
    bettingPayout: null,
    players: [],
    ...overrides,
  };
}

/** "+N" beside a results-row name. Run with `npx tsx utils/resultPayoutLabel.test.ts`. */
export function runResultPayoutLabelTests(): void {
  const eva = row("eva", "Eva", 4, 3, 1);
  const jim = row("jim", "Jim", 2, 3, 2);
  const paid = broadcast([eva, jim]);

  assertEqual(
    resultPayoutLabel({ playerId: "eva", playerName: "Eva" }, source({ bettingPayout: paid })),
    "+4",
    "payout column value, not the +1 net",
  );
  assertEqual(
    resultPayoutLabel({ playerId: "jim", playerName: "Jim" }, source({ bettingPayout: paid })),
    "+2",
    "second player's payout",
  );
  assertEqual(
    resultPayoutLabel(
      { playerId: "eva", playerName: "Eva" },
      source({ bettingPayout: broadcast([row("eva", "Eva", 0, 3, 1)]) }),
    ),
    "+0",
    "zero payout is +0",
  );
  assertEqual(
    resultPayoutLabel(
      { playerId: "eva", playerName: "Eva" },
      source({ isBettingRound: false, bettingPayout: paid }),
    ),
    null,
    "absent when the round is not a betting round",
  );

  const late = [seat("eva", "Eva", 4, 3, 1), seat("jim", "Jim", 0, 3, 2)];
  assertEqual(
    resultPayoutLabel({ playerId: "eva", playerName: "Eva" }, source({ players: late })),
    "+4",
    "late joiner uses schema betPayout",
  );
  assertEqual(
    resultPayoutLabel({ playerId: "jim", playerName: "Jim" }, source({ players: late })),
    "+0",
    "schema payout of 0 is +0",
  );
  assertEqual(
    resultPayoutLabel(
      { playerId: "eva", playerName: "Eva" },
      source({ isBettingRound: false, players: late }),
    ),
    null,
    "schema payout stays hidden on a normal round",
  );
  assertEqual(
    resultPayoutLabel(
      { playerId: "eva", playerName: "Eva" },
      source({ phase: "playing", players: late }),
    ),
    null,
    "schema payout is not shown before resolution",
  );

  assertEqual(
    resultPayoutLabel(
      { playerId: "eva", playerName: "Eva" },
      source({
        bettingPayout: paid,
        players: [seat("eva", "Eva", 99, 3, 1)],
      }),
    ),
    "+4",
    "broadcast payout wins over a different schema value",
  );
  assertEqual(
    resultPayoutLabel({ playerName: "eva" }, source({ bettingPayout: paid })),
    "+4",
    "name match when the results row has no id",
  );
  assertEqual(
    resultPayoutLabel({ playerId: "missing", playerName: "Nobody" }, source({ bettingPayout: paid })),
    null,
    "no label for a player the payout source does not list",
  );

  const crowd = Array.from({ length: 12 }, (_, index) =>
    row(`p${index + 1}`, `Player ${index + 1}`, index === 0 ? 0 : index, 1, index + 1),
  );
  const battle = source({ bettingPayout: broadcast(crowd, 12), bettingPot: 12 });
  assertEqual(
    resultPayoutLabel({ playerId: "p1", playerName: "Player 1" }, battle),
    "+0",
    "battle royale first place with a zero payout",
  );
  assertEqual(
    resultPayoutLabel({ playerId: "p12", playerName: "Player 12" }, battle),
    "+11",
    "twelfth player still gets their own payout",
  );
}

runResultPayoutLabelTests();
