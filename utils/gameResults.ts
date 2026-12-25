/**
 * Round results payload helpers.
 * 2v2 results with a `teams` array render as team cards. Battle Royale keeps
 * the existing per-player leaderboard and timeline rows.
 */

export interface TwoVTwoTeamMember {
  playerId: string;
  playerName: string;
  scoreValue?: number;
  scoreLabel?: string;
}

export interface TwoVTwoTeamResult {
  teamIndex: 0 | 1;
  teamLabel: string;
  members: TwoVTwoTeamMember[];
  teamScore: number;
  teamScoreLabel: string;
  isWinner: boolean;
}

export interface ParsedGameResult {
  type?: unknown;
  mode?: unknown;
  title?: unknown;
  teams?: unknown;
  leaderboard?: unknown;
  timeline?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readOptionalScoreValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function readOptionalScoreLabel(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.trim() ? value : undefined;
}

function readMember(value: unknown): TwoVTwoTeamMember | null {
  if (!isRecord(value)) return null;
  const playerId = readString(value.playerId);
  if (!playerId) return null;
  const member: TwoVTwoTeamMember = {
    playerId,
    playerName: readString(value.playerName),
  };
  const scoreValue = readOptionalScoreValue(value.scoreValue);
  const scoreLabel = readOptionalScoreLabel(value.scoreLabel);
  if (scoreValue !== undefined) member.scoreValue = scoreValue;
  if (scoreLabel !== undefined) member.scoreLabel = scoreLabel;
  return member;
}

function readTeam(value: unknown, fallbackIndex: number): TwoVTwoTeamResult | null {
  if (!isRecord(value)) return null;
  const members = Array.isArray(value.members)
    ? value.members.map(readMember).filter((member): member is TwoVTwoTeamMember => member != null)
    : [];
  if (members.length === 0) return null;

  const teamIndex = value.teamIndex === 1 ? 1 : value.teamIndex === 0 ? 0 : fallbackIndex === 1 ? 1 : 0;
  const teamLabel =
    readString(value.teamLabel) || (teamIndex === 1 ? "TEAM 2" : "TEAM 1");
  const teamScore = typeof value.teamScore === "number" && Number.isFinite(value.teamScore)
    ? value.teamScore
    : 0;
  const teamScoreLabel = readString(value.teamScoreLabel) || String(teamScore);

  return {
    teamIndex,
    teamLabel,
    members,
    teamScore,
    teamScoreLabel,
    isWinner: value.isWinner === true,
  };
}

/** Parse `LobbyState.lastGameResult`. Invalid JSON returns null. */
export function parseGameResult(raw: string): ParsedGameResult | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * True when this payload is a 2v2 leaderboard or timeline that includes teams.
 * Missing or empty `teams` falls back to the existing per-player rows.
 */
export function isTwoVTwoTeamResult(data: unknown): boolean {
  if (!isRecord(data)) return false;
  if (data.mode !== "2v2") return false;
  if (data.type !== "leaderboard" && data.type !== "timeline") return false;
  return twoVTwoTeams(data) != null;
}

/** Normalized team cards, or null when the payload should use player rows. */
export function twoVTwoTeams(data: unknown): TwoVTwoTeamResult[] | null {
  if (!isRecord(data) || data.mode !== "2v2") return null;
  if (!Array.isArray(data.teams) || data.teams.length === 0) return null;
  const teams = data.teams
    .map((team, index) => readTeam(team, index))
    .filter((team): team is TwoVTwoTeamResult => team != null);
  return teams.length > 0 ? teams : null;
}

/** First letter of a visible name, for the results avatar. */
export function resultAvatarInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0]!.toUpperCase() : "?";
}
