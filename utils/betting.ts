import type {
  BettingPayoutEvent,
  BettingRoundEvent,
  LobbyPlayer,
} from "../store/lobbySlice";
import { visibleRoundNumber } from "./rounds";

/**
 * Fields that decide the mode label for the round on screen.
 * `currentGameType` can still say "1v1" or "2v2" on the chart before a
 * betting round, because the server does not clear it until the wheel starts.
 */
export interface GameTypeSource {
  phase: string;
  roundCount: number;
  currentGameType: string;
  /**
   * Server `LobbyState.isBettingRound` for the round on screen.
   * Null when that schema field is absent.
   */
  isBettingRound: boolean | null;
  /** `BettingRoundEvent`, sent when that round's wheel first starts. */
  bettingRound: Pick<BettingRoundEvent, "roundCount" | "mode"> | null;
}

/**
 * Same rule as the server: a betting round is a positive multiple of 5.
 * Round 0 and anything that is not a whole number are not betting rounds.
 */
export function isBettingRoundNumber(roundNumber: number): boolean {
  return Number.isInteger(roundNumber) && roundNumber > 0 && roundNumber % 5 === 0;
}

/**
 * The round whose mode is on screen.
 * Chart, wheel, countdown, and playing show `roundCount + 1`.
 * Resolution and game over show `roundCount`. The lobby has no round.
 */
export function displayedRoundNumber(phase: string, roundCount: number): number | null {
  return visibleRoundNumber(phase, roundCount);
}

/**
 * `LobbyState.isBettingRound` when the server sent a boolean.
 * Null when the field is missing, so the round number can decide.
 */
export function readServerBettingFlag(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

/**
 * True when the round on screen is a betting round, so the label is Battle Royale
 * no matter what `currentGameType` still says.
 *
 * A boolean `isBettingRound` is the server's answer, including a round queued
 * by `dev_force_betting`. On the chart that flag is already true before the spin.
 * When the field is missing, a positive multiple of 5 is a betting round.
 * The lobby has no round number, so a missing flag uses `BettingRoundEvent`.
 */
export function roundIsBetting(source: GameTypeSource): boolean {
  if (typeof source.isBettingRound === "boolean") return source.isBettingRound;
  const shown = displayedRoundNumber(source.phase, source.roundCount);
  if (shown != null) return isBettingRoundNumber(shown);
  return source.bettingRound != null && source.bettingRound.mode === "BR";
}

/**
 * Mode label for the round on screen.
 * A betting round is always "BATTLE ROYALE". Any other round keeps the short code
 * the server stored (`1v1`, `2v2`, or `BR`).
 */
export function displayedGameType(source: GameTypeSource): string {
  return displayMode(source.currentGameType, roundIsBetting(source));
}

/** Battle Royale is spelled out on a betting round. Other rounds keep the short code. */
export function displayMode(gameType: string, isBettingRound: boolean): string {
  if (isBettingRound) return "BATTLE ROYALE";
  return gameType;
}

export function formatBetNet(net: number): string {
  if (net > 0) return `+${net}`;
  return `${net}`;
}

type BetSchemaPlayer = Pick<
  LobbyPlayer,
  "id" | "name" | "betWager" | "betPayout" | "betNet" | "betRank"
>;

/**
 * Prefer the broadcast. A late joiner missed it, so the resolution screen
 * rebuilds the same rows from the schema fields.
 * This is the source the old Payout column read.
 */
function payoutBoard(
  bettingPayout: BettingPayoutEvent | null,
  players: readonly BetSchemaPlayer[],
  isBettingRound: boolean,
  bettingPot: number,
  bettingRefunded: boolean,
  phase: string,
): BettingPayoutEvent | null {
  if (bettingPayout) return bettingPayout;
  if (!isBettingRound) return null;
  if (phase !== "resolution" && phase !== "gameover") return null;

  const involved = players.filter(
    (player) =>
      player.betWager !== 0 ||
      player.betPayout !== 0 ||
      player.betNet !== 0 ||
      player.betRank !== 0,
  );
  if (involved.length === 0 && !bettingRefunded) return null;

  return {
    roundCount: 0,
    pot: bettingPot,
    refunded: bettingRefunded,
    reason: bettingRefunded ? "no-action" : "payout",
    payouts: involved.map((player) => ({
      playerId: player.id,
      name: player.name,
      wager: player.betWager,
      payout: player.betPayout,
      net: player.betNet,
      rank: player.betRank,
    })),
  };
}

export interface ResultPayoutSource {
  isBettingRound: boolean;
  phase: string;
  bettingPot: number;
  bettingRefunded: boolean;
  bettingPayout: BettingPayoutEvent | null;
  players: readonly BetSchemaPlayer[];
}

/**
 * "+N" beside a name on the betting-round results list.
 * N is that player's payout from the same source as the old Payout column:
 * the BettingPayout broadcast, or schema `betPayout` when the broadcast was missed.
 * 0 is "+0". Any other round returns null.
 */
export function resultPayoutLabel(
  player: { playerId?: string | null; playerName?: string | null },
  source: ResultPayoutSource,
): string | null {
  if (!source.isBettingRound) return null;
  const board = payoutBoard(
    source.bettingPayout,
    source.players,
    true,
    source.bettingPot,
    source.bettingRefunded,
    source.phase,
  );
  if (!board) return null;
  const payout = payoutOnBoard(board, player);
  if (typeof payout !== "number" || !Number.isFinite(payout)) return null;
  return `+${payout}`;
}

function payoutOnBoard(
  board: BettingPayoutEvent,
  player: { playerId?: string | null; playerName?: string | null },
): number | undefined {
  const id = typeof player.playerId === "string" ? player.playerId : "";
  if (id) {
    const byId = board.payouts.find((row) => row.playerId === id);
    if (byId) return byId.payout;
  }
  const name = typeof player.playerName === "string" ? player.playerName.trim().toLowerCase() : "";
  if (!name) return undefined;
  const byName = board.payouts.find((row) => row.name.trim().toLowerCase() === name);
  return byName?.payout;
}

/** Net chip for the chart scoreboard. Hidden on the chart before the wheel starts. */
export function displayedBetNet(
  player: Pick<LobbyPlayer, "id" | "betWager" | "betPayout" | "betNet" | "betRank">,
  options: {
    isBettingRound: boolean;
    phase: string;
    bettingRound: BettingRoundEvent | null;
    bettingPayout: BettingPayoutEvent | null;
  },
): number | null {
  const { isBettingRound, phase, bettingRound, bettingPayout } = options;
  if (bettingPayout) {
    const row = bettingPayout.payouts.find((payout) => payout.playerId === player.id);
    if (row) return row.net;
  }
  if (!isBettingRound || phase === "chart" || phase === "lobby") return null;
  const listed = bettingRound?.wagers.some((wager) => wager.playerId === player.id) ?? false;
  const involved =
    listed ||
    player.betWager !== 0 ||
    player.betPayout !== 0 ||
    player.betNet !== 0 ||
    player.betRank !== 0;
  if (!involved) return null;
  return player.betNet;
}
