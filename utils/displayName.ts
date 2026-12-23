/**
 * Online display-name rules, server validation, and the 7-day rename cooldown.
 * Party mode keeps its own free-typed lobby name and does not use this helper.
 */

import type { OnlineHubClient, ProfileRow } from "./friends";

export const DISPLAY_NAME_MIN_LENGTH = 3;
export const DISPLAY_NAME_MAX_LENGTH = 16;
export const DISPLAY_NAME_COOLDOWN_DAYS = 7;
export const DISPLAY_NAME_VALIDATE_PATH = "/api/display-name/validate";
export const DISPLAY_NAME_RULES_HINT =
  "3–16 characters · letters, numbers, spaces & basic punctuation";
/** Friendly moderation copy. Never repeats the rejected word. */
export const DISPLAY_NAME_NOT_ALLOWED_MESSAGE =
  "That display name isn't allowed. Please pick another.";

export const DISPLAY_NAME_REASONS = [
  "too_short",
  "too_long",
  "invalid_chars",
  "not_allowed",
  "taken_in_room",
  "cooldown",
] as const;

export type DisplayNameReason = (typeof DISPLAY_NAME_REASONS)[number];

export type DisplayNameValidation =
  | { ok: true; displayName: string; source: "server" | "local" }
  | { ok: false; reason: DisplayNameReason; message: string; source: "server" | "local" };

export type DisplayNameCooldown = {
  allowed: boolean;
  remainingMs: number;
  remainingDays: number;
  availableAt: Date | null;
  message: string | null;
};

export type DisplayNameProfile = {
  display_name?: string | null;
  display_name_confirmed?: boolean | null;
  display_name_updated_at?: string | null;
};

const ALLOWED_NAME = /^[A-Za-z0-9 ._'\-!]+$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const VALIDATE_TIMEOUT_MS = 4000;

const REASON_ALIASES: Record<string, DisplayNameReason> = {
  too_short: "too_short",
  tooShort: "too_short",
  "too-short": "too_short",
  too_long: "too_long",
  tooLong: "too_long",
  "too-long": "too_long",
  invalid_chars: "invalid_chars",
  invalidChars: "invalid_chars",
  invalid_characters: "invalid_chars",
  "invalid-chars": "invalid_chars",
  not_allowed: "not_allowed",
  notAllowed: "not_allowed",
  "not-allowed": "not_allowed",
  taken_in_room: "taken_in_room",
  takenInRoom: "taken_in_room",
  "taken-in-room": "taken_in_room",
  cooldown: "cooldown",
};

export function isDisplayNameReason(value: unknown): value is DisplayNameReason {
  return typeof value === "string" && (DISPLAY_NAME_REASONS as readonly string[]).includes(value);
}

export function normalizeDisplayNameReason(value: unknown): DisplayNameReason | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (isDisplayNameReason(trimmed)) return trimmed;
  return REASON_ALIASES[trimmed] ?? REASON_ALIASES[trimmed.replace(/\s+/g, "_").toLowerCase()] ?? null;
}

export function displayNameRejectionMessage(
  reason: DisplayNameReason,
  extras?: { cooldownMessage?: string | null },
): string {
  switch (reason) {
    case "too_short":
      return "Name is too short. Use at least 3 characters.";
    case "too_long":
      return "Name is too long. Use at most 16 characters.";
    case "invalid_chars":
      return "Name has invalid characters. Use letters, numbers, spaces, and . _ - ' ! only.";
    case "not_allowed":
      return DISPLAY_NAME_NOT_ALLOWED_MESSAGE;
    case "taken_in_room":
      return "That name is taken in this room.";
    case "cooldown":
      return extras?.cooldownMessage?.trim() || "You can change your name again later.";
  }
}

const EXTRA_INVISIBLE_CODE_POINTS = new Set([
  0x034f, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180b, 0x180c, 0x180d,
]);

/** Drop format, zero-width, and other invisible characters before trim/collapse. */
export function stripInvisibleDisplayNameChars(value: string): string {
  let result = "";
  for (const char of value.replace(/\p{Cf}/gu, "")) {
    const code = char.codePointAt(0) ?? 0;
    if (EXTRA_INVISIBLE_CODE_POINTS.has(code)) continue;
    result += char;
  }
  return result;
}

/**
 * Client pre-normalization aligned with the server: strip invisibles, trim
 * edges, and collapse internal whitespace. The server remains the authority.
 */
export function normalizeDisplayNameInput(value: string): string {
  return stripInvisibleDisplayNameChars(value).trim().replace(/\s+/g, " ");
}

export function validateDisplayNameLocal(value: string): DisplayNameValidation {
  const displayName = normalizeDisplayNameInput(value);
  if (displayName.length < DISPLAY_NAME_MIN_LENGTH) {
    return {
      ok: false,
      reason: "too_short",
      message: displayNameRejectionMessage("too_short"),
      source: "local",
    };
  }
  if (displayName.length > DISPLAY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      reason: "too_long",
      message: displayNameRejectionMessage("too_long"),
      source: "local",
    };
  }
  if (!ALLOWED_NAME.test(displayName)) {
    return {
      ok: false,
      reason: "invalid_chars",
      message: displayNameRejectionMessage("invalid_chars"),
      source: "local",
    };
  }
  return { ok: true, displayName, source: "local" };
}

export function needsDisplayNameOnboarding(profile: DisplayNameProfile | null | undefined): boolean {
  if (!profile) return false;
  const name = typeof profile.display_name === "string" ? profile.display_name.trim() : "";
  if (!name) return true;
  return profile.display_name_confirmed === false;
}

/**
 * Moderator force-reset writes `Player-<shortId>`, clears confirmation, and
 * wipes the rename cooldown so `/single/home` can prompt for a new name.
 */
export function isModeratorDisplayNameReset(profile: DisplayNameProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.display_name_confirmed !== false) return false;
  return profile.display_name_updated_at == null || profile.display_name_updated_at === "";
}

function parseTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDisplayNameCooldownDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function displayNameCooldownMessage(cooldown: DisplayNameCooldown): string | null {
  if (cooldown.allowed || !cooldown.availableAt) return null;
  if (cooldown.remainingDays <= 1) {
    return `You can change your name again on ${formatDisplayNameCooldownDate(cooldown.availableAt)}`;
  }
  return `You can change your name again in ${cooldown.remainingDays} days`;
}

export function displayNameCooldownOnDateMessage(cooldown: DisplayNameCooldown): string | null {
  if (cooldown.allowed || !cooldown.availableAt) return null;
  return `You can change your name again on ${formatDisplayNameCooldownDate(cooldown.availableAt)}`;
}

export function displayNameCooldown(
  updatedAt: string | null | undefined,
  now: Date = new Date(),
  confirmed?: boolean | null,
): DisplayNameCooldown {
  if (confirmed === false) {
    return {
      allowed: true,
      remainingMs: 0,
      remainingDays: 0,
      availableAt: null,
      message: null,
    };
  }
  const changedAt = parseTimestamp(updatedAt);
  if (!changedAt) {
    return {
      allowed: true,
      remainingMs: 0,
      remainingDays: 0,
      availableAt: null,
      message: null,
    };
  }
  const availableAt = new Date(changedAt.getTime() + DISPLAY_NAME_COOLDOWN_DAYS * MS_PER_DAY);
  const remainingMs = availableAt.getTime() - now.getTime();
  if (remainingMs <= 0) {
    return {
      allowed: true,
      remainingMs: 0,
      remainingDays: 0,
      availableAt,
      message: null,
    };
  }
  const remainingDays = Math.max(1, Math.ceil(remainingMs / MS_PER_DAY));
  const next: DisplayNameCooldown = {
    allowed: false,
    remainingMs,
    remainingDays,
    availableAt,
    message: null,
  };
  next.message = displayNameCooldownMessage(next);
  return next;
}

function readReasonFromBody(body: unknown): DisplayNameReason | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  return (
    normalizeDisplayNameReason(record.reason) ??
    normalizeDisplayNameReason(record.code) ??
    normalizeDisplayNameReason(record.error) ??
    normalizeDisplayNameReason(record.status)
  );
}

function readNormalizedName(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const record = body as Record<string, unknown>;
  const candidate =
    (typeof record.normalizedName === "string" && record.normalizedName) ||
    (typeof record.displayName === "string" && record.displayName) ||
    (typeof record.display_name === "string" && record.display_name) ||
    (typeof record.name === "string" && record.name) ||
    fallback;
  return normalizeDisplayNameInput(candidate);
}

function serverAccepted(body: unknown, status: number): boolean | null {
  if (!body || typeof body !== "object") {
    if (status >= 200 && status < 300) return true;
    return null;
  }
  const record = body as Record<string, unknown>;
  if (typeof record.ok === "boolean") return record.ok;
  if (typeof record.valid === "boolean") return record.valid;
  if (typeof record.allowed === "boolean") return record.allowed;
  if (status >= 200 && status < 300 && !readReasonFromBody(body)) return true;
  if (readReasonFromBody(body)) return false;
  return null;
}

export function parseDisplayNameServerResponse(
  body: unknown,
  status: number,
  fallbackName: string,
): DisplayNameValidation | null {
  const accepted = serverAccepted(body, status);
  if (accepted === true) {
    return { ok: true, displayName: readNormalizedName(body, fallbackName), source: "server" };
  }
  const reason = readReasonFromBody(body) ?? (status === 409 ? "taken_in_room" : status === 429 ? "cooldown" : null);
  if (accepted === false || reason) {
    const mapped = reason ?? "not_allowed";
    const serverMessage =
      body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message.trim()
        : "";
    return {
      ok: false,
      reason: mapped,
      // Moderation copy is fixed so a server payload can never echo the rejected word.
      message:
        mapped === "not_allowed"
          ? displayNameRejectionMessage("not_allowed")
          : serverMessage || displayNameRejectionMessage(mapped),
      source: "server",
    };
  }
  return null;
}

export type ValidateDisplayNameOptions = {
  httpUrl?: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  takenNames?: string[];
};

function namesMatch(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetchImpl(url, { ...init, signal: controller?.signal });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function validateDisplayName(
  value: string,
  options: ValidateDisplayNameOptions = {},
): Promise<DisplayNameValidation> {
  const local = validateDisplayNameLocal(value);
  const displayName = local.ok ? local.displayName : normalizeDisplayNameInput(value);
  const taken = options.takenNames ?? [];
  if (local.ok && taken.some((name) => namesMatch(name, local.displayName))) {
    return {
      ok: false,
      reason: "taken_in_room",
      message: displayNameRejectionMessage("taken_in_room"),
      source: "local",
    };
  }

  const httpUrl = options.httpUrl?.replace(/\/+$/, "") ?? "";
  if (!httpUrl) return local;

  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchWithTimeout(
      fetchImpl,
      `${httpUrl}${DISPLAY_NAME_VALIDATE_PATH}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ displayName, name: displayName }),
      },
      options.timeoutMs ?? VALIDATE_TIMEOUT_MS,
    );
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const parsed = parseDisplayNameServerResponse(body, response.status, displayName);
    if (parsed) return parsed;
    if (response.status === 404 || response.status === 501 || response.status >= 500) return local;
    if (!response.ok && !local.ok) return local;
    return local;
  } catch {
    return local;
  }
}

const PROFILE_NAME_COLUMNS =
  "user_id, display_name, avatar_color, status, display_name_confirmed, display_name_updated_at";

export async function saveOwnDisplayName(
  client: OnlineHubClient,
  userId: string,
  displayName: string,
  now: Date = new Date(),
): Promise<ProfileRow> {
  const updatedAt = now.toISOString();
  const result = await client
    .from("profiles")
    .update({
      display_name: displayName,
      display_name_confirmed: true,
      display_name_updated_at: updatedAt,
    })
    .eq("user_id", userId)
    .select(PROFILE_NAME_COLUMNS)
    .maybeSingle();
  if (result.error) {
    throw new Error(result.error.message || "Could not save display name.");
  }
  const row = result.data && typeof result.data === "object" ? (result.data as Record<string, unknown>) : null;
  return {
    user_id: userId,
    display_name: typeof row?.display_name === "string" ? row.display_name : displayName,
    avatar_color: typeof row?.avatar_color === "string" ? row.avatar_color : "#FACC15",
    status: (typeof row?.status === "string" ? row.status : "online") as ProfileRow["status"],
    display_name_confirmed: true,
    display_name_updated_at:
      typeof row?.display_name_updated_at === "string" ? row.display_name_updated_at : updatedAt,
  };
}
