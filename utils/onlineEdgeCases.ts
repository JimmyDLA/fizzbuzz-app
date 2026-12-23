/**
 * Online edge-case helpers for ON-14: ready deadlines, idle kick / cooldown,
 * long wait, join/leave toasts, reconnect / seat expiry, and early match end.
 */

import type { PodiumEntry, StandingEntry } from "./rounds";
import { ONLINE_MIN_PLAYERS } from "./matchmaking";

export const READY_DEADLINE_URGENT_MS = 10_000;
export const LONG_WAIT_MS = 30_000;
export const ONLINE_IDLE_KICK_CODE = 4011;
export const ONLINE_IDLE_KICK_REASON = "idle";
export const IDLE_KICK_EVENT = "idle_kick";
export const REQUEUE_COOLDOWN_CODE = "REQUEUE_COOLDOWN";
export const REPORT_COOLDOWN_CODE = "REPORT_COOLDOWN";
export const REPORT_COOLDOWN_TITLE = "You're on a short cooldown";
export const REPORT_COOLDOWN_MESSAGE =
  "This account is on a short cooldown after several reports. Try again later.";
export const FAILED_TO_RECONNECT_CODE = 4003;
export const CONSENTED_LEAVE_CODE = 4000;
export const ONLINE_STARTING_SCORE = 5;
export const IDLE_KICK_TITLE = "You were removed for not readying up";
export const SEAT_EXPIRED_TITLE = "You were removed from the match";
export const MATCH_ENDED_TITLE = "Match ended";
export const MATCH_ENDED_BODY = "Too few players remained to continue the match.";
export const STILL_LOOKING_TITLE = "STILL LOOKING FOR PLAYERS…";
export const RECONNECTING_COPY = "Reconnecting...";
export const SINGLE_KICKED_ROUTE = "/single/kicked";
export const SINGLE_REMOVED_ROUTE = "/single/removed";
export const SINGLE_MATCH_ENDED_ROUTE = "/single/match-ended";
/** No dedicated practice screen existed under `app/`; this is the solo practice route. */
export const SINGLE_PRACTICE_ROUTE = "/single/practice";
export const ONLINE_TOAST_MS = 2800;

export type RosterSeat = {
  id: string;
  name: string;
  userId?: string;
};

export type IdleKickNotice = {
  reason: string;
  message: string;
  cooldownUntil: number | null;
  remainingMs: number;
};

export type RequeueCooldown = {
  remainingMs: number;
  cooldownUntil: number;
};

export type OnlineExitKind = "idle-kick" | "seat-expired" | "match-ended";

export type OnlineLeaveAction =
  | "keep-game-over"
  | "idle-kick"
  | "seat-expired"
  | "match-ended"
  | "exit-home";

export type EarlyMatchEndAction = "none" | "podium" | "match-ended";

function readFiniteNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** Remaining ready-up time. `0` when the deadline is idle, paused, or already past. */
export function readyDeadlineRemainingMs(readyDeadlineAt: number, nowMs: number): number {
  if (!Number.isFinite(readyDeadlineAt) || readyDeadlineAt <= 0) return 0;
  if (!Number.isFinite(nowMs)) return 0;
  return Math.max(0, readyDeadlineAt - nowMs);
}

export function shouldShowReadyDeadline(input: {
  isReady: boolean;
  isConnected?: boolean;
  readyDeadlineAt: number;
}): boolean {
  if (input.isReady) return false;
  if (input.isConnected === false) return false;
  return Number.isFinite(input.readyDeadlineAt) && input.readyDeadlineAt > 0;
}

/** `m:ss` clock for a ready deadline, e.g. `0:45` or `0:09`. */
export function formatReadyDeadline(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil((Number.isFinite(remainingMs) ? remainingMs : 0) / 1000));
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${pad2(seconds)}`;
}

/** Urgent styling applies in the last 10 seconds, including exactly 10s. */
export function isReadyDeadlineUrgent(remainingMs: number): boolean {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return false;
  return remainingMs <= READY_DEADLINE_URGENT_MS;
}

export function readIdleKick(payload: unknown): IdleKickNotice | null {
  if (!payload || typeof payload !== "object") return null;
  const row = payload as {
    reason?: unknown;
    message?: unknown;
    cooldownUntil?: unknown;
    remainingMs?: unknown;
  };
  const reason = typeof row.reason === "string" ? row.reason.trim() : "";
  const message = typeof row.message === "string" && row.message.trim()
    ? row.message.trim()
    : IDLE_KICK_TITLE;
  const remainingMs = Math.max(0, readFiniteNumber(row.remainingMs) ?? 0);
  const until = readFiniteNumber(row.cooldownUntil);
  const cooldownUntil = until != null && until > 0 ? until : remainingMs > 0 ? Date.now() + remainingMs : null;
  if (reason && reason !== ONLINE_IDLE_KICK_REASON && reason !== "idle") {
    // Still accept a payload that carries the idle-kick fields.
    if (!message) return null;
  }
  return {
    reason: reason || ONLINE_IDLE_KICK_REASON,
    message,
    cooldownUntil,
    remainingMs,
  };
}

export function isIdleKickLeave(code: number | null | undefined, reason?: string | null): boolean {
  if (code === ONLINE_IDLE_KICK_CODE) return true;
  const trimmed = typeof reason === "string" ? reason.trim().toLowerCase() : "";
  return trimmed === ONLINE_IDLE_KICK_REASON;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

function errorHasCode(error: unknown, code: string): boolean {
  const message = errorText(error);
  if (new RegExp(code, "i").test(message)) return true;
  if (error && typeof error === "object" && (error as { code?: unknown }).code === code) return true;
  const data = error && typeof error === "object" ? (error as { data?: unknown }).data : null;
  return Boolean(data && typeof data === "object" && (data as { code?: unknown }).code === code);
}

function parseJoinCooldown(error: unknown, code: string, nowMs: number): RequeueCooldown | null {
  if (!errorHasCode(error, code)) return null;

  const message = errorText(error);
  const remainingMatch = message.match(/remainingMs\s*=\s*(\d+)/i);
  const untilMatch = message.match(/cooldownUntil\s*=\s*(\d+)/i);
  const retryMatch = message.match(/retryAfterSec\s*=\s*(\d+)/i);
  let remainingMs = remainingMatch ? Number(remainingMatch[1]) : NaN;
  let cooldownUntil = untilMatch ? Number(untilMatch[1]) : NaN;

  const extras = error && typeof error === "object" ? (error as Record<string, unknown>) : null;
  if (!Number.isFinite(remainingMs) && extras) {
    remainingMs = readFiniteNumber(extras.remainingMs) ?? NaN;
  }
  if (!Number.isFinite(cooldownUntil) && extras) {
    cooldownUntil = readFiniteNumber(extras.cooldownUntil) ?? NaN;
  }
  if (!Number.isFinite(remainingMs) && retryMatch) {
    remainingMs = Number(retryMatch[1]) * 1000;
  }
  if (!Number.isFinite(remainingMs) && extras) {
    const retryAfterSec = readFiniteNumber(extras.retryAfterSec);
    if (retryAfterSec != null) remainingMs = retryAfterSec * 1000;
  }

  if (!Number.isFinite(remainingMs) || remainingMs < 0) {
    remainingMs = Number.isFinite(cooldownUntil) ? Math.max(0, cooldownUntil - nowMs) : 0;
  }
  if (!Number.isFinite(cooldownUntil) || cooldownUntil <= 0) {
    cooldownUntil = nowMs + remainingMs;
  }
  remainingMs = Math.max(0, Math.min(remainingMs, Math.max(0, cooldownUntil - nowMs)));
  return { remainingMs, cooldownUntil };
}

/** Parse `REQUEUE_COOLDOWN` from a join rejection, including remainingMs / cooldownUntil. */
export function parseRequeueCooldown(error: unknown, nowMs = Date.now()): RequeueCooldown | null {
  return parseJoinCooldown(error, REQUEUE_COOLDOWN_CODE, nowMs);
}

/** Parse `REPORT_COOLDOWN` from OnlineRoom.onAuth, including remainingMs / cooldownUntil / retryAfterSec. */
export function parseReportCooldown(error: unknown, nowMs = Date.now()): RequeueCooldown | null {
  return parseJoinCooldown(error, REPORT_COOLDOWN_CODE, nowMs);
}

export function cooldownRemainingMs(
  cooldownUntil: number | null | undefined,
  nowMs: number,
  remainingMs?: number | null,
): number {
  if (typeof cooldownUntil === "number" && Number.isFinite(cooldownUntil) && cooldownUntil > 0) {
    if (!Number.isFinite(nowMs)) return 0;
    return Math.max(0, cooldownUntil - nowMs);
  }
  if (typeof remainingMs === "number" && Number.isFinite(remainingMs)) {
    return Math.max(0, remainingMs);
  }
  return 0;
}

/** Live cooldown clock, e.g. `4:32`. */
export function formatCooldownClock(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil((Number.isFinite(remainingMs) ? remainingMs : 0) / 1000));
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${pad2(seconds)}`;
}

/** `"Try again in 4:32"` while a cooldown is active. */
export function formatCooldownCountdown(remainingMs: number): string {
  return `Try again in ${formatCooldownClock(remainingMs)}`;
}

export function isLongWait(input: {
  playerCount: number;
  waitingSinceMs: number | null;
  nowMs: number;
  thresholdMs?: number;
  minPlayers?: number;
}): boolean {
  const minPlayers = input.minPlayers ?? ONLINE_MIN_PLAYERS;
  const thresholdMs = input.thresholdMs ?? LONG_WAIT_MS;
  if (!Number.isFinite(input.playerCount) || input.playerCount >= minPlayers) return false;
  if (input.waitingSinceMs == null || !Number.isFinite(input.waitingSinceMs)) return false;
  if (!Number.isFinite(input.nowMs)) return false;
  return input.nowMs - input.waitingSinceMs >= thresholdMs;
}

export function playerJoinedToast(name: string): string {
  const trimmed = name.trim() || "A player";
  return `${trimmed} joined`;
}

export function playerLeftToast(name: string): string {
  const trimmed = name.trim() || "A player";
  return `${trimmed} left`;
}

function trimmedId(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function isLocalRosterSeat(
  seat: RosterSeat,
  localId?: string | null,
  localUserId?: string | null,
): boolean {
  const sessionId = trimmedId(localId);
  const userId = trimmedId(localUserId);
  if (sessionId && trimmedId(seat.id) === sessionId) return true;
  if (userId && trimmedId(seat.userId) === userId) return true;
  return false;
}

/**
 * Join / leave toasts from a roster snapshot.
 * `previous == null` is the initial room snapshot and produces no toasts.
 * The local player is matched by session id and by account `userId`, so a
 * second seat of the same account never toasts `<YOU> joined`.
 */
export function diffRosterToasts(
  previous: readonly RosterSeat[] | null,
  next: readonly RosterSeat[],
  localId?: string | null,
  localUserId?: string | null,
): string[] {
  if (previous == null) return [];
  const prevMap = new Map(previous.map((seat) => [seat.id, seat.name]));
  const nextMap = new Map(next.map((seat) => [seat.id, seat.name]));
  const toasts: string[] = [];
  for (const seat of next) {
    if (!seat.id || prevMap.has(seat.id)) continue;
    if (isLocalRosterSeat(seat, localId, localUserId)) continue;
    toasts.push(playerJoinedToast(seat.name));
  }
  for (const seat of previous) {
    if (!seat.id || nextMap.has(seat.id)) continue;
    if (isLocalRosterSeat(seat, localId, localUserId)) continue;
    toasts.push(playerLeftToast(seat.name));
  }
  return toasts;
}

export function shouldShowOnlineReconnectBanner(input: {
  matchKind: string | null | undefined;
  reconnecting: boolean;
  gameOver: boolean;
}): boolean {
  return input.matchKind === "online" && input.reconnecting && !input.gameOver;
}

export function isSeatExpiredLeave(input: {
  code?: number | null;
  reason?: string | null;
  idleKick?: boolean;
  intentional?: boolean;
  gameOver?: boolean;
}): boolean {
  if (input.intentional || input.gameOver || input.idleKick) return false;
  if (isIdleKickLeave(input.code, input.reason)) return false;
  if (input.code === CONSENTED_LEAVE_CODE) return false;
  return true;
}

export function onlineMatchHasScores(input: {
  podium?: readonly unknown[] | null;
  standings?: readonly unknown[] | null;
  roundCount?: number | null;
  players?: readonly { score?: number | null }[] | null;
}): boolean {
  if (input.podium && input.podium.length > 0) return true;
  if (input.standings && input.standings.length > 0) return true;
  if (typeof input.roundCount === "number" && input.roundCount > 0) return true;
  const players = input.players ?? [];
  return players.some((player) => {
    const score = typeof player.score === "number" ? player.score : ONLINE_STARTING_SCORE;
    return score !== ONLINE_STARTING_SCORE;
  });
}

export function seatedPlayerCount(players: readonly { id?: string }[] | null | undefined): number {
  return Array.isArray(players) ? players.length : 0;
}

/** Online match in progress with fewer than 3 seats still held. */
export function decideEarlyMatchEnd(input: {
  matchKind: string | null | undefined;
  phase: string | null | undefined;
  seatedCount: number;
  hasScores: boolean;
}): EarlyMatchEndAction {
  if (input.matchKind !== "online") return "none";
  const phase = typeof input.phase === "string" ? input.phase : "";
  if (!phase || phase === "lobby" || phase === "gameover") return "none";
  if (input.seatedCount >= ONLINE_MIN_PLAYERS) return "none";
  return input.hasScores ? "podium" : "match-ended";
}

export function decideOnlineLeave(input: {
  matchKind: string | null | undefined;
  gameOver: boolean;
  intentional: boolean;
  idleKick: boolean;
  code?: number | null;
  reason?: string | null;
  matchEndedEarly?: boolean;
}): OnlineLeaveAction {
  if (input.gameOver) return "keep-game-over";
  if (input.matchKind !== "online") return "exit-home";
  if (input.intentional) return "exit-home";
  if (input.idleKick || isIdleKickLeave(input.code, input.reason)) return "idle-kick";
  if (input.matchEndedEarly) return "match-ended";
  if (isSeatExpiredLeave(input)) return "seat-expired";
  return "exit-home";
}

export function standingsFromPlayers(
  players: readonly { id: string; name: string; score: number }[],
): StandingEntry[] {
  const ranked = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
  const rows: StandingEntry[] = [];
  let place = 1;
  for (let i = 0; i < ranked.length; i += 1) {
    if (i > 0 && ranked[i].score !== ranked[i - 1].score) {
      place = i + 1;
    }
    rows.push({
      sessionId: ranked[i].id,
      name: ranked[i].name,
      points: ranked[i].score,
      place,
      tied: false,
    });
  }
  const counts = new Map<number, number>();
  for (const row of rows) counts.set(row.place, (counts.get(row.place) ?? 0) + 1);
  return rows.map((row) => ({ ...row, tied: (counts.get(row.place) ?? 0) > 1 }));
}

export function podiumFromStandings(standings: readonly StandingEntry[]): PodiumEntry[] {
  return standings
    .filter((row) => row.place >= 1 && row.place <= 3)
    .map((row) => ({
      place: row.place,
      playerId: row.sessionId,
      name: row.name,
      score: row.points,
    }));
}
