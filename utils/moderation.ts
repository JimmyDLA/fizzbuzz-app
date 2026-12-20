/**
 * Online report/block HTTP client, blocked-name masking, and Settings support email.
 * Party Mode never uses these helpers. Google, Apple, and Email sessions only.
 */


export const REPORTS_PATH = "/api/online/reports";
export const BLOCKS_PATH = "/api/online/blocks";
export const REPORT_NOTE_MAX_LENGTH = 500;
export const BLOCKED_PLAYER_NAME = "Blocked player";
export const DEFAULT_SUPPORT_EMAIL = "support@fizzbuzz.app";
export const REPORT_RATE_LIMITED_CODE = "REPORT_RATE_LIMITED";
export const REPORT_SUCCESS_MESSAGE = "Thanks. Your report was sent.";
export const REPORT_RATE_LIMITED_MESSAGE =
  "You've sent several reports recently. Please wait a bit and try again.";
export const REPORT_NETWORK_MESSAGE = "Could not send that report. Check your connection and try again.";
export const BLOCK_NETWORK_MESSAGE = "Could not update that block. Check your connection and try again.";
export const REPORT_AUTH_MESSAGE = "Please sign in again";

export const REPORT_REASONS = ["offensive_name", "cheating", "harassment", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: "offensive_name", label: "Offensive name" },
  { value: "cheating", label: "Cheating" },
  { value: "harassment", label: "Harassment" },
  { value: "other", label: "Other" },
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REQUEST_TIMEOUT_MS = 8000;

export type BlockedUserIdSet = ReadonlySet<string> | readonly string[];

export type ReportPlayerInput = {
  reportedUserId: string;
  matchId?: string | null;
  reason: ReportReason;
  note?: string | null;
};

export type ReportPlayerResult = {
  reportedUserId: string;
  reason: ReportReason;
  matchId: string | null;
};

export type ModerationRequestOptions = {
  httpUrl?: string | null;
  accessToken?: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  getAccessToken?: () => Promise<string | null>;
};

export class ModerationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ModerationError";
    this.code = code;
    this.status = status;
  }
}

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === "string" && (REPORT_REASONS as readonly string[]).includes(value);
}

export function isUserUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

/** Colyseus room ids are not UUIDs. Only a UUID is sent as `matchId`. */
export function matchIdForReport(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return isUserUuid(trimmed) ? trimmed : null;
}

export function normalizeReportNote(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, REPORT_NOTE_MAX_LENGTH);
}

export function reportNoteCount(value: string): number {
  return Math.min(REPORT_NOTE_MAX_LENGTH, value.length);
}

export function supportEmail(
  envValue: string | undefined = process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
): string {
  const trimmed = typeof envValue === "string" ? envValue.trim() : "";
  return trimmed || DEFAULT_SUPPORT_EMAIL;
}

export function supportMailtoUrl(email = supportEmail()): string {
  return `mailto:${email}`;
}

function blockedSet(blockedUserIds: BlockedUserIdSet | null | undefined): Set<string> {
  if (!blockedUserIds) return new Set();
  if (blockedUserIds instanceof Set) return blockedUserIds;
  return new Set(
    [...blockedUserIds].filter((id): id is string => typeof id === "string" && id.trim().length > 0),
  );
}

export function isBlockedUserId(
  userId: string | null | undefined,
  blockedUserIds: BlockedUserIdSet | null | undefined,
): boolean {
  const id = typeof userId === "string" ? userId.trim() : "";
  if (!id) return false;
  return blockedSet(blockedUserIds).has(id);
}

/**
 * Local display name for a player. Blocked online accounts render as
 * `"Blocked player"` on this device. Missing user ids keep the original name.
 */
export function getVisiblePlayerName(
  userId: string | null | undefined,
  displayName: string,
  blockedUserIds: BlockedUserIdSet | null | undefined,
): string {
  if (isBlockedUserId(userId, blockedUserIds)) return BLOCKED_PLAYER_NAME;
  return displayName;
}

export function canModerateOnlinePlayer(input: {
  matchKind?: string | null;
  isSelf?: boolean;
  userId?: string | null;
  localUserId?: string | null;
}): boolean {
  if (input.matchKind !== "online") return false;
  if (input.isSelf) return false;
  const userId = typeof input.userId === "string" ? input.userId.trim() : "";
  if (!userId) return false;
  const localUserId = typeof input.localUserId === "string" ? input.localUserId.trim() : "";
  if (localUserId && localUserId === userId) return false;
  return true;
}

export function userIdForSession(
  players: readonly { id?: string; userId?: string | null }[] | null | undefined,
  sessionId: string | null | undefined,
): string | null {
  const id = typeof sessionId === "string" ? sessionId.trim() : "";
  if (!id || !players) return null;
  const player = players.find((row) => row.id === id);
  const userId = typeof player?.userId === "string" ? player.userId.trim() : "";
  return userId || null;
}

export function reportErrorMessage(error: unknown): string {
  if (error instanceof ModerationError) {
    if (error.code === REPORT_RATE_LIMITED_CODE || error.status === 429) {
      return REPORT_RATE_LIMITED_MESSAGE;
    }
    if (error.status === 401 || error.code === "UNAUTHORIZED" || error.code === "AUTH_REQUIRED") {
      return REPORT_AUTH_MESSAGE;
    }
    if (error.message.trim()) return error.message;
  }
  return REPORT_NETWORK_MESSAGE;
}

export function blockErrorMessage(error: unknown): string {
  if (error instanceof ModerationError && error.message.trim() && error.status !== 0) {
    if (error.status === 401) return REPORT_AUTH_MESSAGE;
    return error.message;
  }
  return BLOCK_NETWORK_MESSAGE;
}

function readErrorCode(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as { error?: unknown; code?: unknown };
  if (typeof record.error === "string" && record.error.trim()) return record.error.trim();
  if (typeof record.code === "string" && record.code.trim()) return record.code.trim();
  return null;
}

function readErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const message = (body as { message?: unknown }).message;
  return typeof message === "string" && message.trim() ? message.trim() : fallback;
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetchImpl(url, { ...init, signal: controller?.signal });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function defaultHttpUrl(): Promise<string | null> {
  try {
    const { getServerHttpUrl } = await import("./appServerUrl");
    return getServerHttpUrl();
  } catch {
    return null;
  }
}

async function defaultAccessToken(): Promise<string | null> {
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import("../lib/supabase");
    const { resolveOnlineAccessToken } = await import("./matchmaking");
    if (!isSupabaseConfigured()) return null;
    const result = await resolveOnlineAccessToken(getSupabaseClient().auth);
    return result.ok ? result.accessToken : null;
  } catch {
    return null;
  }
}

async function resolveRequestAuth(options: ModerationRequestOptions): Promise<{
  httpUrl: string;
  accessToken: string;
  fetchImpl: typeof fetch;
  timeoutMs: number;
}> {
  const resolvedUrl = options.httpUrl === undefined ? await defaultHttpUrl() : options.httpUrl;
  const httpUrl = resolvedUrl?.replace(/\/+$/, "") ?? "";
  if (!httpUrl) {
    throw new ModerationError("NETWORK", REPORT_NETWORK_MESSAGE, 0);
  }
  const accessToken =
    (typeof options.accessToken === "string" && options.accessToken.trim()) ||
    (await (options.getAccessToken ?? defaultAccessToken)()) ||
    "";
  if (!accessToken) {
    throw new ModerationError("UNAUTHORIZED", REPORT_AUTH_MESSAGE, 401);
  }
  return {
    httpUrl,
    accessToken,
    fetchImpl: options.fetchImpl ?? fetch,
    timeoutMs: options.timeoutMs ?? REQUEST_TIMEOUT_MS,
  };
}

async function moderationFetch(
  path: string,
  init: RequestInit,
  options: ModerationRequestOptions,
): Promise<{ status: number; body: unknown }> {
  const auth = await resolveRequestAuth(options);
  let response: Response;
  try {
    response = await fetchWithTimeout(
      auth.fetchImpl,
      `${auth.httpUrl}${path}`,
      {
        ...init,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${auth.accessToken}`,
          ...(init.body ? { "Content-Type": "application/json" } : {}),
          ...(init.headers ?? {}),
        },
      },
      auth.timeoutMs,
    );
  } catch {
    throw new ModerationError("NETWORK", REPORT_NETWORK_MESSAGE, 0);
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

function throwIfFailed(status: number, body: unknown, fallback: string): void {
  if (status >= 200 && status < 300) return;
  const code = readErrorCode(body) ?? (status === 429 ? REPORT_RATE_LIMITED_CODE : "REQUEST_FAILED");
  const message =
    code === REPORT_RATE_LIMITED_CODE
      ? REPORT_RATE_LIMITED_MESSAGE
      : readErrorMessage(body, fallback);
  throw new ModerationError(code, message, status);
}

export async function reportPlayer(
  input: ReportPlayerInput,
  options: ModerationRequestOptions = {},
): Promise<ReportPlayerResult> {
  if (!isUserUuid(input.reportedUserId)) {
    throw new ModerationError("INVALID_REPORTED_USER_ID", "That player cannot be reported.", 400);
  }
  if (!isReportReason(input.reason)) {
    throw new ModerationError("INVALID_REASON", "Pick a report reason.", 400);
  }
  const matchId = matchIdForReport(input.matchId ?? null);
  const note = normalizeReportNote(input.note ?? null);
  const { status, body } = await moderationFetch(
    REPORTS_PATH,
    {
      method: "POST",
      body: JSON.stringify({
        reportedUserId: input.reportedUserId.trim(),
        matchId,
        reason: input.reason,
        note,
      }),
    },
    options,
  );
  throwIfFailed(status, body, REPORT_NETWORK_MESSAGE);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    reportedUserId:
      typeof record.reportedUserId === "string" ? record.reportedUserId : input.reportedUserId.trim(),
    reason: isReportReason(record.reason) ? record.reason : input.reason,
    matchId: typeof record.matchId === "string" ? record.matchId : matchId,
  };
}

export async function fetchBlockedUsers(options: ModerationRequestOptions = {}): Promise<string[]> {
  const { status, body } = await moderationFetch(BLOCKS_PATH, { method: "GET" }, options);
  throwIfFailed(status, body, BLOCK_NETWORK_MESSAGE);
  const listed =
    body && typeof body === "object" && Array.isArray((body as { blockedUserIds?: unknown }).blockedUserIds)
      ? (body as { blockedUserIds: unknown[] }).blockedUserIds
      : [];
  return listed
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    .map((id) => id.trim());
}

export async function blockPlayer(
  blockedUserId: string,
  options: ModerationRequestOptions = {},
): Promise<{ blockedUserId: string }> {
  if (!isUserUuid(blockedUserId)) {
    throw new ModerationError("INVALID_BLOCKED_USER_ID", "That player cannot be blocked.", 400);
  }
  const { status, body } = await moderationFetch(
    BLOCKS_PATH,
    { method: "POST", body: JSON.stringify({ blockedUserId: blockedUserId.trim() }) },
    options,
  );
  throwIfFailed(status, body, BLOCK_NETWORK_MESSAGE);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    blockedUserId:
      typeof record.blockedUserId === "string" && record.blockedUserId.trim()
        ? record.blockedUserId.trim()
        : blockedUserId.trim(),
  };
}

export async function unblockPlayer(
  blockedUserId: string,
  options: ModerationRequestOptions = {},
): Promise<{ unblockedUserId: string }> {
  if (!isUserUuid(blockedUserId)) {
    throw new ModerationError("INVALID_BLOCKED_USER_ID", "That player cannot be unblocked.", 400);
  }
  const { status, body } = await moderationFetch(
    `${BLOCKS_PATH}/${encodeURIComponent(blockedUserId.trim())}`,
    { method: "DELETE" },
    options,
  );
  throwIfFailed(status, body, BLOCK_NETWORK_MESSAGE);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    unblockedUserId:
      typeof record.unblockedUserId === "string" && record.unblockedUserId.trim()
        ? record.unblockedUserId.trim()
        : blockedUserId.trim(),
  };
}
