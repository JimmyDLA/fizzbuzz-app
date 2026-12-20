/**
 * Public online-mode player count for the Play Online hub.
 * Reads `GET /api/online/presence` over HTTP. Friend-list presence stays on
 * the existing hub helpers and is not used for this count.
 */

import { ONLINE_MIN_PLAYERS } from "./matchmaking";

export const ONLINE_PRESENCE_PATH = "/api/online/presence";
export const ONLINE_PRESENCE_POLL_MS = 15_000;
export const ONLINE_PRESENCE_TIMEOUT_MS = 4000;
export const ONLINE_LOW_COUNT_THRESHOLD = ONLINE_MIN_PLAYERS;
export const ONLINE_PLAYERS_LOADING_LABEL = "Checking who's online…";
export const LOW_COUNT_PROMPT_TITLE = "NOT MANY PLAYERS ONLINE";
export const LOW_COUNT_PROMPT_BODY =
  "Online matches need at least 3 players. Invite friends in Party Mode, or try Practice.";
export const LOW_COUNT_PARTY_LABEL = "PARTY MODE";
export const LOW_COUNT_PRACTICE_LABEL = "PRACTICE";

export type OnlinePresenceSnapshot = {
  onlinePlayers: number;
  waitingInLobby: number;
  activeRooms: number;
  cachedAt: string | null;
};

export type OnlinePresenceStatus = "idle" | "loading" | "ready" | "error";

export type OnlinePresenceState = {
  status: OnlinePresenceStatus;
  snapshot: OnlinePresenceSnapshot | null;
};

export type OnlinePresenceView = {
  countLabel: string | null;
  waitingLabel: string | null;
  loading: boolean;
  showLowCountPrompt: boolean;
};

export type OnlinePresenceFetchResult =
  | { ok: true; snapshot: OnlinePresenceSnapshot }
  | { ok: false; reason: "missing_url" | "network" | "http" | "invalid" };

export type FetchOnlinePresenceOptions = {
  httpUrl?: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

function readNonNegativeInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  if (!Number.isInteger(value)) return null;
  return value;
}

/** Parse the public presence JSON. Invalid or incomplete bodies return null. */
export function parseOnlinePresence(body: unknown): OnlinePresenceSnapshot | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const onlinePlayers = readNonNegativeInt(record.onlinePlayers);
  if (onlinePlayers == null) return null;
  const waitingInLobby =
    record.waitingInLobby == null ? 0 : readNonNegativeInt(record.waitingInLobby);
  const activeRooms = record.activeRooms == null ? 0 : readNonNegativeInt(record.activeRooms);
  if (waitingInLobby == null || activeRooms == null) return null;
  const cachedAt = typeof record.cachedAt === "string" && record.cachedAt.trim() ? record.cachedAt : null;
  return { onlinePlayers, waitingInLobby, activeRooms, cachedAt };
}

export function formatOnlinePlayersLabel(count: number): string {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return safe === 1 ? "1 player online" : `${safe} players online`;
}

export function formatWaitingInLobbyLabel(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const safe = Math.floor(count);
  return safe === 1 ? "1 waiting in lobby" : `${safe} waiting in lobby`;
}

export function isLowOnlineCount(onlinePlayers: number, threshold = ONLINE_LOW_COUNT_THRESHOLD): boolean {
  return Number.isFinite(onlinePlayers) && onlinePlayers < threshold;
}

/**
 * Low-count prompt only after a confirmed snapshot. Loading and a failed
 * first fetch stay hidden so Play Online is never blocked by a guess.
 */
export function shouldShowLowCountPrompt(state: OnlinePresenceState): boolean {
  if (!state.snapshot) return false;
  return isLowOnlineCount(state.snapshot.onlinePlayers);
}

export function onlinePresenceView(state: OnlinePresenceState): OnlinePresenceView {
  if (state.snapshot) {
    return {
      countLabel: formatOnlinePlayersLabel(state.snapshot.onlinePlayers),
      waitingLabel: formatWaitingInLobbyLabel(state.snapshot.waitingInLobby),
      loading: false,
      showLowCountPrompt: shouldShowLowCountPrompt(state),
    };
  }
  if (state.status === "loading" || state.status === "idle") {
    return {
      countLabel: ONLINE_PLAYERS_LOADING_LABEL,
      waitingLabel: null,
      loading: true,
      showLowCountPrompt: false,
    };
  }
  return {
    countLabel: null,
    waitingLabel: null,
    loading: false,
    showLowCountPrompt: false,
  };
}

export function onlinePresenceUrl(httpUrl: string): string {
  return `${httpUrl.replace(/\/+$/, "")}${ONLINE_PRESENCE_PATH}`;
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs: number,
): Promise<Response> {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller?.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchOnlinePresence(
  options: FetchOnlinePresenceOptions = {},
): Promise<OnlinePresenceFetchResult> {
  const httpUrl = options.httpUrl?.trim() ?? "";
  if (!httpUrl) return { ok: false, reason: "missing_url" };
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchWithTimeout(
      fetchImpl,
      onlinePresenceUrl(httpUrl),
      options.timeoutMs ?? ONLINE_PRESENCE_TIMEOUT_MS,
    );
    if (!response.ok) return { ok: false, reason: "http" };
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      return { ok: false, reason: "invalid" };
    }
    const snapshot = parseOnlinePresence(body);
    if (!snapshot) return { ok: false, reason: "invalid" };
    return { ok: true, snapshot };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export type OnlinePresencePoller = {
  start(): void;
  stop(): void;
  refresh(): Promise<void>;
};

export type CreateOnlinePresencePollerOptions = FetchOnlinePresenceOptions & {
  intervalMs?: number;
  getLastSnapshot?: () => OnlinePresenceSnapshot | null;
  onChange: (state: OnlinePresenceState) => void;
  setIntervalImpl?: typeof setInterval;
  clearIntervalImpl?: typeof clearInterval;
};

/**
 * Fetch immediately, then poll while started. Failures keep the last snapshot
 * and never throw into the hub.
 */
export function createOnlinePresencePoller(
  options: CreateOnlinePresencePollerOptions,
): OnlinePresencePoller {
  const intervalMs = options.intervalMs ?? ONLINE_PRESENCE_POLL_MS;
  const setIntervalImpl = options.setIntervalImpl ?? setInterval;
  const clearIntervalImpl = options.clearIntervalImpl ?? clearInterval;
  let stopped = true;
  let generation = 0;
  let inFlight = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastSnapshot: OnlinePresenceSnapshot | null = options.getLastSnapshot?.() ?? null;

  const emit = (state: OnlinePresenceState) => {
    if (stopped) return;
    options.onChange(state);
  };

  const refresh = async () => {
    if (stopped || inFlight) return;
    const gen = generation;
    inFlight = true;
    try {
      const result = await fetchOnlinePresence(options);
      if (stopped || gen !== generation) return;
      if (result.ok) {
        lastSnapshot = result.snapshot;
        emit({ status: "ready", snapshot: result.snapshot });
        return;
      }
      emit({
        status: lastSnapshot ? "ready" : "error",
        snapshot: lastSnapshot,
      });
    } finally {
      inFlight = false;
    }
  };

  return {
    start() {
      if (!stopped) return;
      stopped = false;
      generation += 1;
      lastSnapshot = options.getLastSnapshot?.() ?? lastSnapshot;
      emit({
        status: lastSnapshot ? "ready" : "loading",
        snapshot: lastSnapshot,
      });
      void refresh();
      timer = setIntervalImpl(() => {
        void refresh();
      }, intervalMs);
    },
    stop() {
      stopped = true;
      generation += 1;
      if (timer != null) {
        clearIntervalImpl(timer);
        timer = null;
      }
    },
    refresh,
  };
}
