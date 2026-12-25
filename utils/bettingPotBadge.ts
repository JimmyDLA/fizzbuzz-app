/**
 * Ready Up modal Betting Pot pill.
 * The live schema value is `lobby.bettingPot`. When that is missing or still 0,
 * the wheel's `BettingRoundEvent.pot` is the fallback, then 0.
 */

export interface BettingPotBadgeSource {
  isBettingRound: boolean;
  bettingPot: unknown;
  bettingRoundPot: unknown;
}

export interface BettingPotBadge {
  visible: boolean;
  pot: number;
  /** Null when this is not a betting round, so the pill stays hidden. */
  label: string | null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Live pot shown on the Betting Pot pill.
 * `bettingPot` wins when it is a non-zero finite number.
 * A missing or zero schema pot falls back to `bettingRound.pot`, then 0.
 */
export function liveBettingPot(
  bettingPot: unknown,
  bettingRoundPot: unknown,
): number {
  const live = finiteNumber(bettingPot);
  if (live != null && live !== 0) return live;
  const fallback = finiteNumber(bettingRoundPot);
  if (fallback != null) return fallback;
  return live ?? 0;
}

/** Uppercase pill copy: `BETTING POT 12`. */
export function bettingPotBadgeLabel(pot: number): string {
  const safe = Number.isFinite(pot) ? pot : 0;
  return `BETTING POT ${safe}`;
}

/**
 * Whether the Ready Up modal shows the pot pill, and what it reads.
 * Non-betting rounds keep only the Round X/Y pill.
 */
export function bettingPotBadge(source: BettingPotBadgeSource): BettingPotBadge {
  const pot = liveBettingPot(source.bettingPot, source.bettingRoundPot);
  if (!source.isBettingRound) {
    return { visible: false, pot, label: null };
  }
  return { visible: true, pot, label: bettingPotBadgeLabel(pot) };
}
