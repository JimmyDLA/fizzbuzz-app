/**
 * Wheel pool and the screen that plays each category.
 * Chart, the Wild Card dock, and the game router all read this list.
 * `Stake Your Claim` is a normal entry: 2v2 and Battle Royale.
 */

export const STAKE_YOUR_CLAIM = "Stake Your Claim";

/** Match modes the wheel, Wild Card, and DEV MODE may offer. */
export const MATCH_MODES = ["2v2", "BR"] as const;
export type MatchMode = (typeof MATCH_MODES)[number];

export const MINI_GAME_CATEGORIES: readonly string[] = [
  "Tapping Race",
  "Math Problem",
  "Hot Potato",
  "Lumber Cut",
  "Trivia",
  "Cyclone",
  "Balloon Inflate",
  "Simon Says",
  "Scrabble",
  "Screen Painting",
  "Perfection",
  STAKE_YOUR_CLAIM,
];

/**
 * These games cannot be dealt as 2v2. Screen Painting has no team scoring,
 * so it falls back to Battle Royale with Hot Potato, Simon Says, and
 * Perfection. Stake Your Claim stays off this list.
 */
export const EXCLUDED_2V2_CATEGORIES: readonly string[] = [
  "Simon Says",
  "Perfection",
  "Hot Potato",
  "Screen Painting",
];

/** Component name mounted for each wheel category. */
export const MINI_GAME_SCREEN: Readonly<Record<string, string>> = {
  "Tapping Race": "TappingRaceUI",
  "Math Problem": "MathProblemUI",
  "Hot Potato": "HotPotatoUI",
  "Lumber Cut": "LumberCutUI",
  Trivia: "TriviaUI",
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
  if (mode !== "2v2" && mode !== "BR") return false;
  if (mode === "2v2" && EXCLUDED_2V2_CATEGORIES.includes(category)) return false;
  return true;
}

export function categorySupports2v2(category: string): boolean {
  return categoryAllowsMode(category, "2v2");
}

/**
 * Modes Wild Card and DEV MODE may offer.
 * 2v2 is legal only with exactly 4 connected players and a 2v2-capable game.
 * 2, 3, and 5+ players, and every non-2v2 game, stay Battle Royale.
 */
export function selectableMatchModes(
  connectedCount: number,
  category: string,
): MatchMode[] {
  if (connectedCount === 4 && categorySupports2v2(category)) {
    return ["2v2", "BR"];
  }
  return ["BR"];
}

/** Keep a requested mode when it is still legal; otherwise Battle Royale. */
export function resolveMatchMode(
  requested: string,
  connectedCount: number,
  category: string,
): MatchMode {
  const options = selectableMatchModes(connectedCount, category);
  if (options.includes(requested as MatchMode)) return requested as MatchMode;
  return "BR";
}

/** Wild Card and DEV MODE always seat every connected player. */
export function everyonePlaysRoster(playerIds: readonly string[]): string[] {
  return [...playerIds];
}

export function connectedPlayerIds(
  players: readonly { id: string; isConnected?: boolean }[],
): string[] {
  return players
    .filter((player) => player.isConnected !== false)
    .map((player) => player.id);
}
