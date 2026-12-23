/**
 * Online-mode analytics session helpers.
 * Measures queue wait, fires each match event once, and keeps payloads free of PII.
 */

import { ONLINE_MIN_PLAYERS } from "./matchmaking";
import {
  trackOnlineMatchCompleted,
  trackOnlineMatchFound,
  trackOnlineMatchLeftEarly,
  trackOnlineMatchStarted,
  trackOnlineQueueJoined,
  trackOnlineReadyTimeoutKick,
  trackOnlineReportSent,
  trackOnlineSignIn,
  type OnlineSignInMethod,
} from "./analytics";

let queueJoinedAtMs: number | null = null;
let matchFound = false;
let matchStarted = false;
let matchCompleted = false;
let leftEarly = false;
let readyTimeoutKicked = false;

export function resetOnlineAnalyticsSession(): void {
  queueJoinedAtMs = null;
  matchFound = false;
  matchStarted = false;
  matchCompleted = false;
  leftEarly = false;
  readyTimeoutKicked = false;
}

export function noteOnlineSignIn(method: OnlineSignInMethod): void {
  trackOnlineSignIn(method);
}

export function noteOnlineQueueJoined(nowMs = Date.now()): void {
  resetOnlineAnalyticsSession();
  queueJoinedAtMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  trackOnlineQueueJoined();
}

export function connectedLobbySize(
  players: readonly { isConnected?: boolean }[] | null | undefined,
): number {
  if (!Array.isArray(players)) return 0;
  return players.filter((player) => player.isConnected !== false).length;
}

/** Match found once the online lobby first reaches the minimum player count. */
export function noteOnlineLobbyRoster(
  players: readonly { isConnected?: boolean }[] | null | undefined,
  nowMs = Date.now(),
): void {
  if (queueJoinedAtMs == null || matchFound) return;
  if (connectedLobbySize(players) < ONLINE_MIN_PLAYERS) return;
  matchFound = true;
  const waitMs = Math.max(0, (Number.isFinite(nowMs) ? nowMs : Date.now()) - queueJoinedAtMs);
  trackOnlineMatchFound(waitMs);
}

export function noteOnlineMatchStarted(lobbySize: number): void {
  if (matchStarted) return;
  matchStarted = true;
  const size = Number.isFinite(lobbySize) ? Math.max(0, Math.round(lobbySize)) : 0;
  trackOnlineMatchStarted(size);
}

export function noteOnlinePhase(input: {
  phase?: string | null;
  lobbySize: number;
}): void {
  const phase = typeof input.phase === "string" ? input.phase : "";
  if (!phase || phase === "lobby" || phase === "gameover") return;
  noteOnlineMatchStarted(input.lobbySize);
}

export function noteOnlineMatchCompleted(): void {
  if (matchCompleted) return;
  matchCompleted = true;
  trackOnlineMatchCompleted();
}

export function noteOnlineMatchLeftEarly(input: {
  matchKind?: string | null;
  phase?: string | null;
  gameOver?: boolean;
}): void {
  if (leftEarly || matchCompleted) return;
  if (input.matchKind !== "online") return;
  if (input.gameOver) return;
  const phase = typeof input.phase === "string" ? input.phase : "";
  if (!phase || phase === "lobby" || phase === "gameover") return;
  leftEarly = true;
  trackOnlineMatchLeftEarly();
}

export function noteOnlineReadyTimeoutKick(): void {
  if (readyTimeoutKicked) return;
  readyTimeoutKicked = true;
  trackOnlineReadyTimeoutKick();
}

export function noteOnlineReportSent(): void {
  trackOnlineReportSent();
}

export function onlineAnalyticsSessionSnapshot(): {
  queueJoinedAtMs: number | null;
  matchFound: boolean;
  matchStarted: boolean;
  matchCompleted: boolean;
} {
  return { queueJoinedAtMs, matchFound, matchStarted, matchCompleted };
}
