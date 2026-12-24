/**
 * Balloon Inflate client rules.
 * Battle Royale still ends when the first balloon pops. 2v2 keeps a popped
 * balloon done while the teammate can still pump, and crowns every member of
 * the winning team.
 */

export const BALLOON_POP_SIZE = 100;

export interface BalloonGameData {
  size?: unknown;
  burst?: unknown;
  finished?: unknown;
  winnerId?: unknown;
  timeoutWinners?: unknown;
  poppedPlayerIds?: unknown;
  winnerIds?: unknown;
  winningTeamMembers?: unknown;
  teams?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function readIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0);
}

function readSize(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function parseBalloonGameData(raw: unknown): BalloonGameData {
  if (typeof raw !== "string" || !raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function poppedPlayerIdsFrom(gameData: BalloonGameData | null | undefined): string[] {
  return readIdList(gameData?.poppedPlayerIds);
}

/** A balloon is done when it popped, reached 100, or is listed in `poppedPlayerIds`. */
export function balloonIsPopped(input: {
  playerId?: string | null;
  size?: unknown;
  burst?: unknown;
  poppedPlayerIds?: unknown;
}): boolean {
  if (input.burst === true) return true;
  if (readSize(input.size) >= BALLOON_POP_SIZE) return true;
  const playerId = typeof input.playerId === "string" ? input.playerId : "";
  if (!playerId) return false;
  return readIdList(input.poppedPlayerIds).includes(playerId);
}

/**
 * Pump lock. Battle Royale locks everyone when the match finishes.
 * 2v2 locks only the player whose balloon is already done, unless the match
 * itself has ended, so a teammate can keep pumping after the first pop.
 */
export function balloonPumpLocked(input: {
  mode?: string | null;
  finished?: unknown;
  playerId?: string | null;
  size?: unknown;
  burst?: unknown;
  poppedPlayerIds?: unknown;
}): boolean {
  if (input.mode === "2v2") {
    if (balloonIsPopped(input)) return true;
    return input.finished === true;
  }
  return input.finished === true;
}

function teamMemberIds(team: unknown): string[] {
  if (!isRecord(team) || !Array.isArray(team.members)) return [];
  return team.members
    .map((member) => (isRecord(member) && typeof member.playerId === "string" ? member.playerId : ""))
    .filter((id) => id.length > 0);
}

function winningTeamMemberIds(teams: unknown): string[] {
  if (!Array.isArray(teams)) return [];
  const ids: string[] = [];
  for (const team of teams) {
    if (!isRecord(team) || team.isWinner !== true) continue;
    ids.push(...teamMemberIds(team));
  }
  return ids;
}

function pairedTeammateIds(
  playerId: string,
  selectedPlayerIds: readonly string[] | null | undefined,
): string[] {
  if (!selectedPlayerIds || selectedPlayerIds.length !== 4) return playerId ? [playerId] : [];
  const index = selectedPlayerIds.indexOf(playerId);
  if (index < 0) return [playerId];
  const team = index < 2 ? selectedPlayerIds.slice(0, 2) : selectedPlayerIds.slice(2, 4);
  return team.filter((id) => typeof id === "string" && id.length > 0);
}

/**
 * Winner ids used for crowns.
 * 2v2 prefers team results and winning-team members so both teammates are
 * crowned. Battle Royale keeps `winnerId` and `timeoutWinners`.
 */
export function balloonWinnerIds(input: {
  mode?: string | null;
  finished?: unknown;
  winnerId?: unknown;
  timeoutWinners?: unknown;
  winnerIds?: unknown;
  winningTeamMembers?: unknown;
  teams?: unknown;
  lastWinners?: unknown;
  selectedPlayerIds?: readonly string[] | null;
}): string[] {
  if (input.finished !== true) return [];

  if (input.mode === "2v2") {
    const fromTeams = winningTeamMemberIds(input.teams);
    if (fromTeams.length > 0) return uniqueIds(fromTeams);

    const fromMembers = readIdList(input.winningTeamMembers);
    if (fromMembers.length > 0) return uniqueIds(fromMembers);

    const fromWinnerIds = readIdList(input.winnerIds);
    if (fromWinnerIds.length > 0) return uniqueIds(fromWinnerIds);

    const fromTimeout = readIdList(input.timeoutWinners);
    if (fromTimeout.length > 0) return uniqueIds(fromTimeout);

    const fromLastWinners = readIdList(input.lastWinners);
    if (fromLastWinners.length > 0) return uniqueIds(fromLastWinners);

    const winnerId = typeof input.winnerId === "string" ? input.winnerId : "";
    if (winnerId) return uniqueIds(pairedTeammateIds(winnerId, input.selectedPlayerIds));
    return [];
  }

  const ids = readIdList(input.timeoutWinners);
  if (typeof input.winnerId === "string" && input.winnerId) ids.push(input.winnerId);
  return uniqueIds(ids);
}

export function balloonPlayerIsWinner(
  playerId: string | null | undefined,
  winnerIds: readonly string[],
): boolean {
  return typeof playerId === "string" && playerId.length > 0 && winnerIds.includes(playerId);
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id) => id.length > 0))];
}
