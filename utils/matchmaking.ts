/**
 * Online matchmaking helpers: token refresh, join options, lobby copy,
 * and the synced `startsAt` countdown from OnlineRoom.
 */

export const ONLINE_ROOM_NAME = "online";
export const ONLINE_MIN_PLAYERS = 3;
export const ONLINE_MAX_PLAYERS = 12;
export const SIGN_IN_AGAIN_MESSAGE = "Please sign in again";
export const DISPLAY_NAME_NOT_ALLOWED_CODE = "DISPLAY_NAME_NOT_ALLOWED";
/** Shown when OnlineRoom.onAuth rejects the saved profile name. Never repeats the word. */
export const DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE =
  "Your display name isn't allowed. Please update it in your Profile.";
export const SINGLE_HOME_RENAME_ROUTE = "/single/home?rename=1";
export const TOKEN_REFRESH_SKEW_MS = 60_000;
export const COUNTDOWN_TICK_MS = 100;
export const COUNTDOWN_CANCELLED_EVENT = "countdown_cancelled";
export const SINGLE_HOME_ROUTE = "/single/home";
export const SINGLE_SIGN_IN_ROUTE = "/single";
export const SINGLE_MATCHMAKING_ROUTE = "/single/matchmaking";
export const PARTY_HOME_ROUTE = "/";
export const PARTY_LOBBY_ROUTE = "/lobby";

export type MatchKind = "party" | "online";

export type OnlineJoinOptions = {
  accessToken: string;
  token: string;
};

export type SessionLike = {
  access_token?: string | null;
  expires_at?: number | null;
};

export type AuthSessionClient = {
  getSession(): Promise<{ data: { session: SessionLike | null }; error: unknown }>;
  refreshSession(): Promise<{ data: { session: SessionLike | null }; error: unknown }>;
};

export type TokenResult =
  | { ok: true; accessToken: string }
  | { ok: false; message: typeof SIGN_IN_AGAIN_MESSAGE };

export type MatchmakingPlayer = {
  id: string;
  name: string;
  isReady: boolean;
  isConnected: boolean;
};

export type MatchmakingPhase =
  | "connecting"
  | "waiting-for-players"
  | "waiting-for-ready"
  | "countdown"
  | "starting";

export type MatchmakingStatus = {
  phase: MatchmakingPhase;
  playerCount: number;
  readyCount: number;
  neededPlayers: number;
  countdownSeconds: number;
  banner: "ONLINE MATCH" | "ALL READY!";
  bannerTone: "yellow" | "emerald";
  title: string;
  subtitle: string;
  waitingForMoreCopy: string | null;
};

export function isOnlineMatch(kind: MatchKind | null | undefined): boolean {
  return kind === "online";
}

export function matchExitRoute(kind: MatchKind | null | undefined): typeof SINGLE_HOME_ROUTE | typeof PARTY_HOME_ROUTE {
  return isOnlineMatch(kind) ? SINGLE_HOME_ROUTE : PARTY_HOME_ROUTE;
}

export function matchLobbyRoute(
  kind: MatchKind | null | undefined,
): typeof SINGLE_MATCHMAKING_ROUTE | typeof PARTY_LOBBY_ROUTE {
  return isOnlineMatch(kind) ? SINGLE_MATCHMAKING_ROUTE : PARTY_LOBBY_ROUTE;
}

export function shouldRefreshAccessToken(
  expiresAtSec: number | null | undefined,
  nowMs: number,
  skewMs = TOKEN_REFRESH_SKEW_MS,
): boolean {
  if (typeof expiresAtSec !== "number" || !Number.isFinite(expiresAtSec) || expiresAtSec <= 0) {
    return true;
  }
  if (!Number.isFinite(nowMs)) return true;
  return expiresAtSec * 1000 - nowMs <= skewMs;
}

export function readAccessToken(session: SessionLike | null | undefined): string | null {
  const token = session?.access_token;
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  return trimmed ? trimmed : null;
}

export async function resolveOnlineAccessToken(
  auth: AuthSessionClient,
  nowMs = Date.now(),
): Promise<TokenResult> {
  try {
    const current = await auth.getSession();
    if (current.error) return { ok: false, message: SIGN_IN_AGAIN_MESSAGE };
    let session = current.data.session;
    const existing = readAccessToken(session);
    if (!existing) return { ok: false, message: SIGN_IN_AGAIN_MESSAGE };

    if (shouldRefreshAccessToken(session?.expires_at, nowMs)) {
      const refreshed = await auth.refreshSession();
      if (refreshed.error) return { ok: false, message: SIGN_IN_AGAIN_MESSAGE };
      session = refreshed.data.session;
      const next = readAccessToken(session);
      if (!next) return { ok: false, message: SIGN_IN_AGAIN_MESSAGE };
      return { ok: true, accessToken: next };
    }

    return { ok: true, accessToken: existing };
  } catch {
    return { ok: false, message: SIGN_IN_AGAIN_MESSAGE };
  }
}

/** Join payload OnlineRoom.onAuth reads from options, plus Colyseus auth.token. */
export function buildOnlineJoinOptions(accessToken: string): OnlineJoinOptions {
  const token = accessToken.trim();
  return { accessToken: token, token };
}

export function waitingForMorePlayersText(playerCount: number, minPlayers = ONLINE_MIN_PLAYERS): string {
  const count = Number.isFinite(playerCount) ? Math.max(0, Math.floor(playerCount)) : 0;
  const needed = Math.max(0, minPlayers - count);
  if (needed === 1) return "Waiting for 1 more player";
  return `Waiting for ${needed} more players`;
}

export function needMorePlayersLabel(playerCount: number, minPlayers = ONLINE_MIN_PLAYERS): string {
  const count = Number.isFinite(playerCount) ? Math.max(0, Math.floor(playerCount)) : 0;
  const needed = Math.max(0, minPlayers - count);
  return needed === 1 ? "NEED 1 MORE" : `NEED ${needed} MORE`;
}

export function countdownSecondsRemaining(startsAt: number, nowMs: number): number {
  if (!Number.isFinite(startsAt) || startsAt <= 0) return 0;
  if (!Number.isFinite(nowMs)) return 0;
  return Math.max(0, Math.ceil((startsAt - nowMs) / 1000));
}

export function readCountdownCancelReason(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const reason = (payload as { reason?: unknown }).reason;
  if (typeof reason !== "string") return null;
  const trimmed = reason.trim();
  return trimmed ? trimmed : null;
}

export function countdownCancelledCopy(reason: string | null | undefined): string | null {
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  if (!trimmed) return null;
  return `Countdown cancelled: ${trimmed}`;
}

function joinErrorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

function joinErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const record = error as { code?: unknown; data?: unknown };
  if (typeof record.code === "string" && record.code.trim()) return record.code.trim();
  if (record.data && typeof record.data === "object") {
    const nested = (record.data as { code?: unknown }).code;
    if (typeof nested === "string" && nested.trim()) return nested.trim();
  }
  return null;
}

/** True when OnlineRoom.onAuth rejected the saved display name. */
export function isDisplayNameNotAllowedJoinError(error: unknown): boolean {
  const code = joinErrorCode(error);
  if (code === DISPLAY_NAME_NOT_ALLOWED_CODE) return true;
  const message = joinErrorText(error);
  return /DISPLAY_NAME_NOT_ALLOWED/i.test(message) || /display name isn't allowed/i.test(message);
}

export function onlineJoinErrorMessage(error: unknown): string {
  if (isDisplayNameNotAllowedJoinError(error)) {
    return DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE;
  }
  const message = joinErrorText(error).trim();
  if (!message) return "Could not join a match. Try again.";
  if (/please sign in again/i.test(message) || /AUTH_(REQUIRED|EXPIRED|INVALID)/i.test(message)) {
    return SIGN_IN_AGAIN_MESSAGE;
  }
  const coded = message.match(/^[A-Z0-9_]+:\s*(.+)$/);
  return coded?.[1]?.trim() || message;
}

export function connectedPlayers(players: readonly MatchmakingPlayer[]): MatchmakingPlayer[] {
  return players.filter((player) => player.isConnected !== false);
}

export function deriveMatchmakingStatus(input: {
  connecting: boolean;
  players: readonly MatchmakingPlayer[];
  startsAt: number;
  nowMs: number;
  gamePhase?: string;
  longWait?: boolean;
}): MatchmakingStatus {
  const seated = connectedPlayers(input.players);
  const playerCount = seated.length;
  const readyCount = seated.filter((player) => player.isReady).length;
  const neededPlayers = Math.max(0, ONLINE_MIN_PLAYERS - playerCount);
  const countdownSeconds = countdownSecondsRemaining(input.startsAt, input.nowMs);
  const countdownActive = input.startsAt > 0 && countdownSeconds > 0;
  const leftLobby = typeof input.gamePhase === "string" && input.gamePhase !== "" && input.gamePhase !== "lobby";

  if (input.connecting) {
    return {
      phase: "connecting",
      playerCount,
      readyCount,
      neededPlayers,
      countdownSeconds: 0,
      banner: "ONLINE MATCH",
      bannerTone: "yellow",
      title: "FINDING PLAYERS…",
      subtitle: "PUBLIC LOBBY · 3–12 PLAYERS",
      waitingForMoreCopy: null,
    };
  }

  if (leftLobby) {
    return {
      phase: "starting",
      playerCount,
      readyCount,
      neededPlayers: 0,
      countdownSeconds: 0,
      banner: "ALL READY!",
      bannerTone: "emerald",
      title: "STARTING MATCH…",
      subtitle: `ALL ${playerCount} PLAYERS READY · GET SET!`,
      waitingForMoreCopy: null,
    };
  }

  if (countdownActive) {
    return {
      phase: "countdown",
      playerCount,
      readyCount,
      neededPlayers: 0,
      countdownSeconds,
      banner: "ALL READY!",
      bannerTone: "emerald",
      title: `STARTING IN ${countdownSeconds}…`,
      subtitle: `ALL ${playerCount} PLAYERS READY · GET SET!`,
      waitingForMoreCopy: null,
    };
  }

  if (playerCount < ONLINE_MIN_PLAYERS) {
    return {
      phase: "waiting-for-players",
      playerCount,
      readyCount,
      neededPlayers,
      countdownSeconds: 0,
      banner: "ONLINE MATCH",
      bannerTone: "yellow",
      title: input.longWait ? "STILL LOOKING FOR PLAYERS…" : "WAITING FOR PLAYERS",
      subtitle: `${playerCount} / ${ONLINE_MAX_PLAYERS} PLAYERS · ${needMorePlayersLabel(playerCount)}`,
      waitingForMoreCopy: waitingForMorePlayersText(playerCount),
    };
  }

  return {
    phase: "waiting-for-ready",
    playerCount,
    readyCount,
    neededPlayers: 0,
    countdownSeconds: 0,
    banner: "ONLINE MATCH",
    bannerTone: "yellow",
    title: "WAITING FOR PLAYERS TO READY UP",
    subtitle: `${readyCount}/${playerCount} players ready · Tap Ready when you're set!`,
    waitingForMoreCopy: null,
  };
}
