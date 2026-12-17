export const ROUND_CHOICES = [10, 15, 20, 30, 40, 50] as const;

export type RoundChoice = (typeof ROUND_CHOICES)[number];

export const DEFAULT_TOTAL_ROUNDS: RoundChoice = 10;

export const ROUNDS_ERROR_CODES = ["NOT_HOST", "ROUNDS_LOCKED", "INVALID_ROUNDS"] as const;

export type RoundsErrorCode = (typeof ROUNDS_ERROR_CODES)[number];

export interface PodiumEntry {
  place: number;
  playerId: string;
  name: string;
  score: number;
}

/**
 * Mirrors server `StandingEntry` in field order.
 * `sessionId` is the Colyseus session id (`room.sessionId`, `Player.id`).
 * `points` is the final score. `place` is the competition rank (1, 1, 3).
 * `tied` is true when another row shares `place`.
 */
export interface StandingEntry {
  sessionId: string;
  name: string;
  points: number;
  place: number;
  tied: boolean;
}

/**
 * Mirrors `GameOverEvent` field order after server PR #39:
 * roundCount, totalRounds, podium, standings, hostPlayerId.
 * `standings` and `hostPlayerId` are appended. `podium` stays places 1–3.
 */
export interface GameOverPayload {
  roundCount: number;
  totalRounds: number;
  podium: PodiumEntry[];
  standings: StandingEntry[];
  hostPlayerId: string;
}

/** Portrait bar track on a 393 pt phone: 353 pt content width minus a 5 pt shadow gutter. */
export const BAR_CONTENT_WIDTH = 353;
export const BAR_TRACK_GUTTER = 5;
export const BAR_TRACK = BAR_CONTENT_WIDTH - BAR_TRACK_GUTTER;
/** Minimum bar. Used for 0 points and for scores that would otherwise disappear. */
export const BAR_STUB = 28;
/** Points sit inside the bar at this width, and just outside it when shorter. */
export const POINTS_INSIDE_MIN = 84;

const ROUNDS_ERROR_FALLBACK: Record<RoundsErrorCode, string> = {
  NOT_HOST: "Only the host can set the match length.",
  ROUNDS_LOCKED: "Match length can only be changed in the lobby.",
  INVALID_ROUNDS: "Rounds must be 10, 15, 20, 30, 40, or 50.",
};

export function isRoundChoice(value: unknown): value is RoundChoice {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    (ROUND_CHOICES as readonly number[]).includes(value)
  );
}

export function coerceRoundChoice(value: number): RoundChoice {
  return isRoundChoice(value) ? value : DEFAULT_TOTAL_ROUNDS;
}

/**
 * One step along ROUND_CHOICES. `direction` is +1 or -1, never a raw +5.
 * Values outside the list are coerced first, then moved a single index.
 * The ends stay put.
 */
export function stepRoundChoice(current: number, direction: 1 | -1): RoundChoice {
  const shown = coerceRoundChoice(current);
  const index = ROUND_CHOICES.indexOf(shown);
  const nextIndex = index + (direction < 0 ? -1 : 1);
  if (nextIndex < 0 || nextIndex >= ROUND_CHOICES.length) return shown;
  return ROUND_CHOICES[nextIndex];
}

export function isRoundsErrorCode(value: unknown): value is RoundsErrorCode {
  return (
    typeof value === "string" &&
    (ROUNDS_ERROR_CODES as readonly string[]).includes(value)
  );
}

export function roundsErrorMessage(code: RoundsErrorCode, message?: string): string {
  const trimmed = message?.trim();
  return trimmed ? trimmed : ROUNDS_ERROR_FALLBACK[code];
}

const UPCOMING_PHASES = new Set(["chart", "wheel", "countdown", "playing"]);

/**
 * Round X, or Round X/N when the server sent a match length.
 * `roundCount` is how many resolutions have started. It stays 0 in the lobby,
 * and it does not move for a respin, wild card, abort, or the ready-out back
 * to the chart. The label uses that count during resolution and gameover, and
 * the next number (`roundCount + 1`) while the round is still being played.
 * The lobby stays hidden. A null total means the server has no totalRounds,
 * so the label is "Round X" with no "/N".
 */
export function visibleRoundNumber(phase: string, roundCount: number): number | null {
  if (!Number.isFinite(roundCount) || roundCount < 0) return null;
  if (phase === "resolution" || phase === "gameover") {
    return roundCount > 0 ? roundCount : null;
  }
  if (UPCOMING_PHASES.has(phase)) {
    return roundCount + 1;
  }
  return null;
}

export function roundLabel(
  phase: string,
  roundCount: number,
  totalRounds: number | null,
): string | null {
  const shown = visibleRoundNumber(phase, roundCount);
  if (shown == null) return null;
  if (totalRounds == null || !Number.isFinite(totalRounds) || totalRounds <= 0) {
    return `Round ${shown}`;
  }
  return `Round ${shown}/${totalRounds}`;
}

export function podiumEqual(
  left: readonly PodiumEntry[],
  right: readonly PodiumEntry[],
): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (
      a.place !== b.place ||
      a.playerId !== b.playerId ||
      a.name !== b.name ||
      a.score !== b.score
    ) {
      return false;
    }
  }
  return true;
}

export function standingsEqual(
  left: readonly StandingEntry[],
  right: readonly StandingEntry[],
): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (
      a.sessionId !== b.sessionId ||
      a.name !== b.name ||
      a.points !== b.points ||
      a.place !== b.place ||
      a.tied !== b.tied
    ) {
      return false;
    }
  }
  return true;
}

function readList(value: unknown): unknown[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (
    typeof value === "object" &&
    value !== null &&
    "toArray" in value &&
    typeof (value as { toArray?: unknown }).toArray === "function"
  ) {
    return (value as { toArray: () => unknown[] }).toArray();
  }
  return [];
}

export function normalizePodium(raw: unknown): PodiumEntry[] {
  return readList(raw).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    const place = Number(entry.place);
    const playerId = typeof entry.playerId === "string" ? entry.playerId : "";
    const name = typeof entry.name === "string" ? entry.name : "";
    const score = Number(entry.score);
    // Places above 3 stay. Older servers only send 1–3, which still passes.
    if (!Number.isInteger(place) || place < 1 || !playerId) return [];
    return [
      {
        place,
        playerId,
        name,
        score: Number.isFinite(score) ? score : 0,
      },
    ];
  });
}

/**
 * Reads `LobbyState.standings` or the same list on `GameOverEvent`.
 * Field order on each kept row matches `StandingEntry`.
 * A row with no session id is dropped. `playerId` / `score` are accepted
 * only when the canonical field is missing, so a podium-shaped row can
 * still be read. The tie flag is recomputed later by `rankRows`.
 */
export function normalizeStandings(raw: unknown): StandingEntry[] {
  return readList(raw).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    const place = Number(entry.place);
    const sessionId =
      typeof entry.sessionId === "string"
        ? entry.sessionId
        : typeof entry.playerId === "string"
          ? entry.playerId
          : "";
    const name = typeof entry.name === "string" ? entry.name : "";
    const pointsValue = entry.points !== undefined ? entry.points : entry.score;
    const points = Number(pointsValue);
    if (!Number.isInteger(place) || place < 1 || !sessionId) return [];
    return [
      {
        sessionId,
        name,
        points: Number.isFinite(points) ? points : 0,
        place,
        tied: entry.tied === true,
      },
    ];
  });
}

export function mergeGameOver(
  previous: GameOverPayload | null,
  next: GameOverPayload,
): GameOverPayload {
  if (!previous) return next;
  return {
    roundCount: next.roundCount > 0 ? next.roundCount : previous.roundCount,
    totalRounds: next.totalRounds > 0 ? next.totalRounds : previous.totalRounds,
    podium: next.podium.length > 0 ? next.podium : previous.podium,
    standings: next.standings.length > 0 ? next.standings : previous.standings,
    hostPlayerId: next.hostPlayerId ? next.hostPlayerId : previous.hostPlayerId,
  };
}

export interface PodiumColumn {
  place: number;
  players: PodiumEntry[];
}

/**
 * Visual order is 2nd, 1st, 3rd so the winner sits in the middle.
 * A skipped place (a tie) is omitted, and a short match omits places that
 * nobody earned.
 */
export function podiumColumns(entries: readonly PodiumEntry[]): PodiumColumn[] {
  const byPlace = new Map<number, PodiumEntry[]>();
  for (const entry of entries) {
    const seated = byPlace.get(entry.place) ?? [];
    seated.push(entry);
    byPlace.set(entry.place, seated);
  }
  return [2, 1, 3]
    .filter((place) => (byPlace.get(place)?.length ?? 0) > 0)
    .map((place) => ({ place, players: byPlace.get(place) ?? [] }));
}

export function placeTitle(place: number): string {
  if (place === 1) return "1ST";
  if (place === 2) return "2ND";
  if (place === 3) return "3RD";
  return `${place}`;
}

function ordinalSuffix(place: number): "ST" | "ND" | "RD" | "TH" {
  const n = Math.abs(Math.trunc(place));
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return "TH";
  const mod10 = n % 10;
  if (mod10 === 1) return "ST";
  if (mod10 === 2) return "ND";
  if (mod10 === 3) return "RD";
  return "TH";
}

/**
 * Visual place label. A tie for 1st is CO-WINNERS. Every other tie keeps
 * the T- prefix (T-2ND, T-4TH). A seat alone in its place has no prefix.
 */
export function placeLabel(place: number, tied: boolean): string {
  if (tied && place === 1) return "CO-WINNERS";
  const label = `${Math.abs(Math.trunc(place))}${ordinalSuffix(place)}`;
  return tied ? `T-${label}` : label;
}

/**
 * Sorted by place, then session id. That id order matches the server and
 * is not a further rank. `tied` is recomputed from who shares a place, so
 * a podium row (which has no flag) and a standing row agree.
 */
export function rankRows(entries: readonly StandingEntry[]): StandingEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (a.place !== b.place) return a.place - b.place;
    if (a.sessionId < b.sessionId) return -1;
    if (a.sessionId > b.sessionId) return 1;
    return 0;
  });
  const counts = new Map<number, number>();
  for (const row of sorted) {
    counts.set(row.place, (counts.get(row.place) ?? 0) + 1);
  }
  return sorted.map((row) => ({
    sessionId: row.sessionId,
    name: row.name,
    points: row.points,
    place: row.place,
    tied: (counts.get(row.place) ?? 0) > 1,
  }));
}

function podiumToStandings(podium: readonly PodiumEntry[]): StandingEntry[] {
  return podium.map((entry) => ({
    sessionId: entry.playerId,
    name: entry.name,
    points: entry.score,
    place: entry.place,
    tied: false,
  }));
}

/**
 * Bars prefer `standings`. An empty or missing list falls back to `podium`
 * (places the older server actually sent). Both empty means no standings.
 */
export function rowsForBars(
  standings: readonly StandingEntry[] | null | undefined,
  podium: readonly PodiumEntry[] | null | undefined,
): StandingEntry[] {
  if (standings && standings.length > 0) return rankRows(standings);
  if (podium && podium.length > 0) return rankRows(podiumToStandings(podium));
  return [];
}

/** YOU matches the viewer's `room.sessionId`. Names are never compared. */
export function rowIsViewer(
  row: { sessionId: string },
  viewerSessionId: string | null | undefined,
): boolean {
  return (
    typeof viewerSessionId === "string" &&
    viewerSessionId.length > 0 &&
    row.sessionId === viewerSessionId
  );
}

/**
 * `length = max(stub, track × max(score, 0) / topScore)`.
 * A top score of 0 or less makes every bar the stub, including the leader.
 */
export function barLength(
  score: number,
  topScore: number,
  track: number = BAR_TRACK,
  stub: number = BAR_STUB,
): number {
  if (!(topScore > 0) || !Number.isFinite(topScore)) return stub;
  const safeScore = Number.isFinite(score) ? Math.max(score, 0) : 0;
  const safeTrack = Number.isFinite(track) ? track : 0;
  return Math.max(stub, (safeTrack * safeScore) / topScore);
}

export function topScore(rows: readonly { points: number }[]): number {
  let top = 0;
  for (const row of rows) {
    if (Number.isFinite(row.points) && row.points > top) top = row.points;
  }
  return top;
}

export type PointsPlacement = "inside" | "outside";

/** Inside, right-aligned, at 84 pt and wider. Otherwise just past the bar's right end. */
export function pointsPlacement(length: number): PointsPlacement {
  return length >= POINTS_INSIDE_MIN ? "inside" : "outside";
}

export interface BarRowMetrics {
  barHeight: number;
  labelSize: number;
  nameSize: number;
  rowGap: number;
  labelGap: number;
}

/** Sizes that keep 2 to 12 players on a 393 × 852 portrait screen without scrolling. */
export function barRowMetrics(playerCount: number): BarRowMetrics {
  if (playerCount <= 3) {
    return { barHeight: 44, labelSize: 14, nameSize: 16, rowGap: 18, labelGap: 6 };
  }
  if (playerCount <= 6) {
    return { barHeight: 36, labelSize: 13, nameSize: 15, rowGap: 12, labelGap: 5 };
  }
  if (playerCount <= 10) {
    return { barHeight: 26, labelSize: 11, nameSize: 13, rowGap: 7, labelGap: 3 };
  }
  return { barHeight: 24, labelSize: 11, nameSize: 13, rowGap: 6, labelGap: 3 };
}

/** 12 players use a shorter stagger so the grow sequence stays near 1.4 s. */
export function barStaggerMs(playerCount: number): number {
  return playerCount >= 12 ? 45 : 70;
}

const PLACE_WORDS: Record<number, string> = {
  1: "first",
  2: "second",
  3: "third",
  4: "fourth",
  5: "fifth",
  6: "sixth",
  7: "seventh",
  8: "eighth",
  9: "ninth",
  10: "tenth",
  11: "eleventh",
  12: "twelfth",
};

/**
 * One phrase for the row: place, name, YOU, points.
 * A tie for 1st still reads "Tied for first place" (the badge says CO-WINNERS).
 */
export function rowAccessibilityLabel(
  row: Pick<StandingEntry, "place" | "tied" | "name" | "points">,
  viewer: boolean,
): string {
  const word = PLACE_WORDS[row.place];
  let placePhrase: string;
  if (word) {
    placePhrase = row.tied
      ? `Tied for ${word} place`
      : `${word.charAt(0).toUpperCase()}${word.slice(1)} place`;
  } else {
    const spoken = `${Math.abs(Math.trunc(row.place))}${ordinalSuffix(row.place).toLowerCase()}`;
    placePhrase = row.tied ? `Tied for ${spoken} place` : `${spoken} place`;
  }
  const who = viewer ? `${row.name}, you` : row.name;
  const amount = Math.abs(row.points) === 1 ? `${row.points} point` : `${row.points} points`;
  return `${placePhrase}, ${who}, ${amount}`;
}
