/**
 * How many coins the Game Chart drops after a round, and when each one lands.
 *
 * A normal win is +3. A betting round does not add that +3: the pot payout
 * replaces it, and `net` (payout − wager) is the whole scoreboard change.
 * Coins use that net once. Adding the payout again, or adding +3 on top of
 * the net, would count the same points twice.
 */

/** Leaderboard points a normal win drops as coins. */
export const NORMAL_WIN_POINTS = 3;

export interface ChartCoinPlayer {
  playerId: string;
  isWinner: boolean;
}

export interface ChartCoinPayoutRow {
  playerId?: string | null;
  /** payout − wager. This is the only betting delta the coins read. */
  net?: number | null;
  payout?: number | null;
  wager?: number | null;
}

/**
 * Remembered nets from a BettingPayoutEvent.
 * `payout` is not stored: the stake was already removed, so the score change
 * is `net`, not the gross payout.
 */
export function chartCoinNetsFromPayout(
  payouts: readonly ChartCoinPayoutRow[],
): Record<string, number> {
  const nets: Record<string, number> = {};
  for (const row of payouts) {
    const id = typeof row.playerId === "string" ? row.playerId.trim() : "";
    if (!id) continue;
    const net = typeof row.net === "number" && Number.isFinite(row.net) ? row.net : 0;
    nets[id] = net;
  }
  return nets;
}

/**
 * Coins to drop for one player.
 * `bettingNets` null: 3 for a winner, otherwise none.
 * `bettingNets` set: the positive net, otherwise none. A winner whose score
 * did not rise gets nothing. A player who is not in `lastWinners` still gets
 * coins when their net is positive.
 */
export function chartCoinCount(
  player: ChartCoinPlayer,
  bettingNets: Readonly<Record<string, number>> | null,
): number {
  if (bettingNets) {
    const net = bettingNets[player.playerId];
    if (typeof net !== "number" || !Number.isFinite(net) || net < 1) return 0;
    return Math.floor(net);
  }
  return player.isWinner ? NORMAL_WIN_POINTS : 0;
}

export interface CoinDropStep {
  /** Milliseconds after the drop starts when this coin lands. */
  delayMs: number;
  /** Points still hidden after this landing. 0 on the last coin. */
  pointsLeft: number;
  /** The chart plays the coin sound on the first landing only. */
  playSound: boolean;
}

/**
 * Landing times for a drop of `gain` coins.
 * Three coins land at 200, 450, and 700 ms, matching the chart's coin animation.
 */
export function coinDropSchedule(gain: number): CoinDropStep[] {
  const count = Number.isFinite(gain) ? Math.max(0, Math.floor(gain)) : 0;
  const steps: CoinDropStep[] = [];
  for (let index = 0; index < count; index += 1) {
    steps.push({
      delayMs: 200 + index * 250,
      pointsLeft: count - (index + 1),
      playSound: index === 0,
    });
  }
  return steps;
}
