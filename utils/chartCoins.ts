/**
 * How many coins the Game Chart drops after a round, and when each one lands.
 *
 * A normal win is +3. The chart before a betting round uses that same +3.
 * By then the server has already set `isBettingRound` for the round about to
 * start, and the scoreboard already includes the points just awarded. That
 * flag is the next round. It must not skip the drop for the round that
 * finished.
 *
 * A betting round does not add that +3: the pot payout replaces it, and
 * `net` (payout − wager) is the whole scoreboard change. Coins use that net
 * once. Adding the payout again, or adding +3 on top of the net, would count
 * the same points twice.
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

export interface ChartRoundCoinOptions {
  /**
   * True when the round on the chart is a betting round.
   * That round has not paid out yet. The coins are for the round that
   * just finished, so this flag does not change the count.
   */
  bettingOnScreen: boolean;
  /** True after a pot payout until a normal round is in play. */
  scorePopBlocked: boolean;
  /**
   * Remembered payout nets. Null on a chart that is not a betting settlement,
   * including the chart shown before a betting round starts.
   */
  chartCoinNets: Readonly<Record<string, number>> | null;
}

/**
 * Coins for one player on this chart visit.
 * Null nets and a winner: 3. Null nets and anyone else, or a blocked chart: 0.
 * Nets present: the positive net only, never 3 on top of that net.
 */
export function chartRoundCoinCount(
  player: ChartCoinPlayer,
  options: ChartRoundCoinOptions,
): number {
  if (options.chartCoinNets) {
    return chartCoinCount(player, options.chartCoinNets);
  }
  if (options.scorePopBlocked || !player.isWinner) return 0;
  return NORMAL_WIN_POINTS;
}

export interface ChartCoinDropInput extends ChartRoundCoinOptions {
  phase: string;
  lastWinners: readonly string[];
  players: readonly { playerId: string }[];
  /** Signature already started on this chart visit. Empty when none has. */
  celebratedKey: string;
}

export interface ChartCoinDropPlan {
  /** Coins for each listed player. 0 drops nothing. */
  coinsByPlayerId: Record<string, number>;
  /** True only the first time this visit's drop should start. */
  shouldPlay: boolean;
  /**
   * Remember this after applying the plan.
   * Empty once the screen leaves the chart, so the next visit can play.
   * Unchanged when this call does not start a drop.
   */
  celebratedKey: string;
}

/**
 * What the chart should do with the coin drop for one state snapshot.
 * A second call with the returned `celebratedKey` does not play again.
 * `bettingOnScreen` is part of the snapshot and is not part of the signature,
 * so a betting-round patch does not start another drop.
 */
export function planChartCoinDrop(input: ChartCoinDropInput): ChartCoinDropPlan {
  const winners = new Set(input.lastWinners);
  const coinsByPlayerId: Record<string, number> = {};
  for (const player of input.players) {
    coinsByPlayerId[player.playerId] = chartRoundCoinCount(
      { playerId: player.playerId, isWinner: winners.has(player.playerId) },
      input,
    );
  }

  const celebration = chartCoinCelebration(input);
  return {
    coinsByPlayerId,
    shouldPlay: celebration.shouldPlay,
    celebratedKey: celebration.celebratedKey,
  };
}

export interface ChartCoinCelebrationInput extends ChartRoundCoinOptions {
  phase: string;
  lastWinners: readonly string[];
  celebratedKey: string;
}

/**
 * Whether this chart snapshot should start the drop, and the signature to
 * remember so the same snapshot does not start it again.
 */
export function chartCoinCelebration(
  input: ChartCoinCelebrationInput,
): { shouldPlay: boolean; celebratedKey: string } {
  if (input.phase !== "chart") {
    return { shouldPlay: false, celebratedKey: "" };
  }
  const signature = chartCoinDropSignature(input);
  if (signature == null || signature === input.celebratedKey) {
    return { shouldPlay: false, celebratedKey: input.celebratedKey };
  }
  return { shouldPlay: true, celebratedKey: signature };
}

/**
 * What to do with the chart's pending drop timer.
 * A duplicate patch keeps a timer that is already running. It does not
 * start a second one, and leaving the chart cancels it.
 */
export type ChartCoinDropAction = "reset" | "start" | "keep";

export function chartCoinDropAction(
  phase: string,
  shouldPlay: boolean,
  timerPending: boolean,
): ChartCoinDropAction {
  if (phase !== "chart") return "reset";
  if (shouldPlay && !timerPending) return "start";
  return "keep";
}

function chartCoinDropSignature(input: ChartCoinCelebrationInput): string | null {
  const nets = input.chartCoinNets;
  if (nets != null) {
    const hasCoins = Object.values(nets).some(
      (net) => typeof net === "number" && Number.isFinite(net) && net >= 1,
    );
    if (!hasCoins) return null;
    return `bet:${Object.keys(nets)
      .sort()
      .map((id) => `${id}=${nets[id]}`)
      .join(",")}`;
  }
  if (input.scorePopBlocked || input.lastWinners.length === 0) return null;
  return input.lastWinners.join(",");
}
