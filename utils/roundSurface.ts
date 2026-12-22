/**
 * Which screen paints a live mini-game.
 *
 * Sitting-out players stay on the Game Chart and see the sit-out banner.
 * That includes Stake Your Claim: the board, round header, timer, score
 * pills, and claim overlays stay on the game screen for contestants, and
 * in the practice modal. Online Mode and Party Mode use the same rule.
 */

export type MiniGameSurface = "game" | "practice" | "none";

export function miniGameSurface(input: {
  gamePhase: string;
  amISelected: boolean;
  isPractice?: boolean;
}): MiniGameSurface {
  if (input.isPractice) return "practice";
  if (input.gamePhase === "playing" && input.amISelected) return "game";
  return "none";
}

/** Chart sit-out card shown while a round is underway and this player is out. */
export function showsChartSitOutBanner(
  gamePhase: string,
  amISelected: boolean,
): boolean {
  return gamePhase !== "chart" && !amISelected;
}

/**
 * Stake Your Claim paints only for a contestant, or for practice.
 * A known sitting-out viewer gets no board, header, timer, or scores.
 */
export function showsStakeYourClaimUi(input: {
  isPractice: boolean;
  viewerId: string | null;
  selectedPlayers: readonly string[];
}): boolean {
  if (input.isPractice) return true;
  if (input.viewerId == null) return true;
  return input.selectedPlayers.includes(input.viewerId);
}
