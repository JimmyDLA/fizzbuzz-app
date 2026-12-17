/**
 * Wheel pool and the screen that plays each category.
 * Chart, the Wild Card dock, and the game router all read this list.
 * `Stake Your Claim` is a normal entry: 1v1, 2v2, and Battle Royale.
 */

export const STAKE_YOUR_CLAIM = "Stake Your Claim";

export const MINI_GAME_CATEGORIES: readonly string[] = [
  "Tapping Race",
  "Math Problem",
  "Hot Potato",
  "Lumber Cut",
  "Trivia",
  "Rock Paper Scissors",
  "Cyclone",
  "Balloon Inflate",
  "Simon Says",
  "Scrabble",
  "Screen Painting",
  "Perfection",
  STAKE_YOUR_CLAIM,
];

/** Wild Card cannot deal these as 2v2. Stake Your Claim is not in this list. */
export const EXCLUDED_2V2_CATEGORIES: readonly string[] = [
  "Rock Paper Scissors",
  "Simon Says",
  "Perfection",
  "Hot Potato",
];

/** Component name mounted for each wheel category. */
export const MINI_GAME_SCREEN: Readonly<Record<string, string>> = {
  "Tapping Race": "TappingRaceUI",
  "Math Problem": "MathProblemUI",
  "Hot Potato": "HotPotatoUI",
  "Lumber Cut": "LumberCutUI",
  Trivia: "TriviaUI",
  "Rock Paper Scissors": "RockPaperScissorsUI",
  Cyclone: "CycloneUI",
  "Balloon Inflate": "BalloonInflateUI",
  "Simon Says": "SimonSaysUI",
  Scrabble: "ScrabbleUI",
  "Screen Painting": "ScreenPaintingUI",
  Perfection: "PerfectionUI",
  [STAKE_YOUR_CLAIM]: "StakeYourClaimUI",
};

/** Wheel slices. Screen Painting stays off the wheel inside Expo Go. */
export function wheelCategories(expoGo: boolean): string[] {
  return MINI_GAME_CATEGORIES.filter(
    (category) => category !== "Screen Painting" || !expoGo,
  );
}

export function categoryAllowsMode(category: string, mode: string): boolean {
  if (!MINI_GAME_CATEGORIES.includes(category)) return false;
  if (mode !== "1v1" && mode !== "2v2" && mode !== "BR") return false;
  if (mode === "2v2" && EXCLUDED_2V2_CATEGORIES.includes(category)) return false;
  return true;
}
