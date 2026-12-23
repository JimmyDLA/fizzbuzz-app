/**
 * Typed online-mode analytics wrapper.
 *
 * No third-party SDK is wired yet. The default sink is a no-op so a future
 * "Add Analytics" ticket can plug in a transport. Every `track` call is gated
 * on the persisted analytics consent preference.
 *
 * ON-17 privacy policy (`fizzbuzz-server` `docs/privacy-policy.md`) lists
 * account, profile, match, report, and block data. It does not disclose
 * analytics or usage metrics, and store-readiness notes say this client has
 * no tracking SDK. Consent therefore defaults to off until the player opts in
 * from Settings. Events never include email, tokens, passwords, or other PII.
 */

import { createDefaultSupabaseStorage } from "./supabaseStorage";

export const ANALYTICS_CONSENT_KEY = "fizzbuzz.analytics.consent";
export const ANALYTICS_CONSENT_GRANTED = "granted";
export const ANALYTICS_CONSENT_DENIED = "denied";

export const ANALYTICS_SETTINGS_LABEL = "Analytics";
export const ANALYTICS_SETTINGS_DETAIL = "Anonymous online play events";

export const ONLINE_SIGN_IN_METHODS = ["email", "google", "apple"] as const;
export type OnlineSignInMethod = (typeof ONLINE_SIGN_IN_METHODS)[number];

export const ONLINE_ANALYTICS_EVENTS = [
  "online_sign_in",
  "online_queue_joined",
  "online_match_found",
  "online_match_started",
  "online_ready_timeout_kick",
  "online_match_completed",
  "online_match_left_early",
  "online_report_sent",
] as const;

export type OnlineAnalyticsEventName = (typeof ONLINE_ANALYTICS_EVENTS)[number];

export type OnlineSignInPayload = { method: OnlineSignInMethod };
export type OnlineMatchFoundPayload = { waitMs: number };
export type OnlineMatchStartedPayload = { lobbySize: number };
export type EmptyAnalyticsPayload = Record<string, never>;

export type AnalyticsEventPayloadMap = {
  online_sign_in: OnlineSignInPayload;
  online_queue_joined: EmptyAnalyticsPayload;
  online_match_found: OnlineMatchFoundPayload;
  online_match_started: OnlineMatchStartedPayload;
  online_ready_timeout_kick: EmptyAnalyticsPayload;
  online_match_completed: EmptyAnalyticsPayload;
  online_match_left_early: EmptyAnalyticsPayload;
  online_report_sent: EmptyAnalyticsPayload;
};

export type AnalyticsPayload<E extends OnlineAnalyticsEventName> = AnalyticsEventPayloadMap[E];

export type AnalyticsEvent<E extends OnlineAnalyticsEventName = OnlineAnalyticsEventName> = {
  name: E;
  payload: AnalyticsPayload<E>;
};

export type AnalyticsSink = {
  send(event: AnalyticsEvent): void | Promise<void>;
};

export type AnalyticsConsentStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

/** Keys that must never reach a sink, even if a caller bypasses the typed API. */
export const DISALLOWED_PII_KEYS = [
  "email",
  "token",
  "accessToken",
  "refreshToken",
  "access_token",
  "refresh_token",
  "idToken",
  "identityToken",
  "password",
  "phone",
  "ip",
  "authorization",
  "displayName",
  "display_name",
  "userId",
  "user_id",
  "note",
] as const;

const ALLOWED_PAYLOAD_KEYS: { [E in OnlineAnalyticsEventName]: readonly string[] } = {
  online_sign_in: ["method"],
  online_queue_joined: [],
  online_match_found: ["waitMs"],
  online_match_started: ["lobbySize"],
  online_ready_timeout_kick: [],
  online_match_completed: [],
  online_match_left_early: [],
  online_report_sent: [],
};

const DISALLOWED_PII_KEY_SET = new Set<string>(
  DISALLOWED_PII_KEYS.map((key) => key.toLowerCase()),
);

export const noopAnalyticsSink: AnalyticsSink = {
  send() {
    // Future ticket picks a transport. Until then, consented events are dropped here.
  },
};

export function createMemoryAnalyticsSink(): AnalyticsSink & {
  events: AnalyticsEvent[];
  clear(): void;
} {
  const events: AnalyticsEvent[] = [];
  return {
    events,
    clear() {
      events.length = 0;
    },
    send(event) {
      events.push({
        name: event.name,
        payload: { ...event.payload },
      } as AnalyticsEvent);
    },
  };
}

function wrapConsentStore(store: {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
}): AnalyticsConsentStore {
  return {
    async getItem(key) {
      return (await store.getItem(key)) ?? null;
    },
    async setItem(key, value) {
      await store.setItem(key, value);
    },
  };
}

export function createMemoryConsentStore(
  initial: Record<string, string> = {},
): AnalyticsConsentStore & { snapshot(): Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    snapshot: () => Object.fromEntries(map.entries()),
    async getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
  };
}

function isOnlineAnalyticsEventName(value: unknown): value is OnlineAnalyticsEventName {
  return typeof value === "string" && (ONLINE_ANALYTICS_EVENTS as readonly string[]).includes(value);
}

export function isOnlineSignInMethod(value: unknown): value is OnlineSignInMethod {
  return typeof value === "string" && (ONLINE_SIGN_IN_METHODS as readonly string[]).includes(value);
}

function isDisallowedPiiKey(key: string): boolean {
  return DISALLOWED_PII_KEY_SET.has(key.toLowerCase());
}

function readFiniteNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Keep only the whitelist for this event and drop every PII / unknown key.
 * Returns null when a required typed field is missing or invalid.
 */
export function sanitizeAnalyticsPayload(
  name: OnlineAnalyticsEventName,
  payload: unknown,
): AnalyticsPayload<OnlineAnalyticsEventName> | null {
  const source =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : {};

  if (name === "online_sign_in") {
    if (!isOnlineSignInMethod(source.method)) return null;
    return { method: source.method };
  }

  if (name === "online_match_found") {
    const waitMs = readFiniteNumber(source.waitMs);
    if (waitMs == null || waitMs < 0) return null;
    return { waitMs: Math.round(waitMs) };
  }

  if (name === "online_match_started") {
    const lobbySize = readFiniteNumber(source.lobbySize);
    if (lobbySize == null || lobbySize < 0) return null;
    return { lobbySize: Math.round(lobbySize) };
  }

  const allowed = new Set(ALLOWED_PAYLOAD_KEYS[name]);
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (isDisallowedPiiKey(key)) continue;
    if (!allowed.has(key)) continue;
    cleaned[key] = value;
  }
  return cleaned as EmptyAnalyticsPayload;
}

export function payloadContainsPii(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  if (Array.isArray(payload)) return payload.some((entry) => payloadContainsPii(entry));
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (isDisallowedPiiKey(key)) return true;
    if (typeof value === "string" && /@/.test(value) && key.toLowerCase() !== "method") return true;
    if (value && typeof value === "object" && payloadContainsPii(value)) return true;
  }
  return false;
}

type ConsentListener = () => void;

let sink: AnalyticsSink = noopAnalyticsSink;
let consentStore: AnalyticsConsentStore = wrapConsentStore(createDefaultSupabaseStorage());
let consentGranted = false;
let consentHydrated = false;
let consentWriteSeq = 0;
const consentListeners = new Set<ConsentListener>();

function emitConsent() {
  for (const listener of consentListeners) listener();
}

export function configureAnalytics(options: {
  sink?: AnalyticsSink;
  consentStore?: AnalyticsConsentStore;
} = {}): void {
  if (options.sink) sink = options.sink;
  if (options.consentStore) consentStore = wrapConsentStore(options.consentStore);
}

export function resetAnalyticsForTests(): void {
  sink = noopAnalyticsSink;
  consentStore = wrapConsentStore(createMemoryConsentStore());
  consentGranted = false;
  consentHydrated = false;
  consentWriteSeq = 0;
}

export function subscribeAnalyticsConsent(listener: ConsentListener): () => void {
  consentListeners.add(listener);
  return () => {
    consentListeners.delete(listener);
  };
}

export function getAnalyticsConsent(): boolean {
  return consentGranted;
}

export function isAnalyticsConsentHydrated(): boolean {
  return consentHydrated;
}

function parseStoredConsent(raw: string | null): boolean {
  return raw === ANALYTICS_CONSENT_GRANTED;
}

export async function hydrateAnalyticsConsent(): Promise<boolean> {
  const seq = consentWriteSeq;
  try {
    const stored = await consentStore.getItem(ANALYTICS_CONSENT_KEY);
    if (seq === consentWriteSeq) {
      consentGranted = parseStoredConsent(stored);
    }
  } catch {
    if (seq === consentWriteSeq) consentGranted = false;
  }
  consentHydrated = true;
  emitConsent();
  return consentGranted;
}

export async function setAnalyticsConsent(granted: boolean): Promise<void> {
  consentWriteSeq += 1;
  consentGranted = granted === true;
  consentHydrated = true;
  emitConsent();
  try {
    await consentStore.setItem(
      ANALYTICS_CONSENT_KEY,
      consentGranted ? ANALYTICS_CONSENT_GRANTED : ANALYTICS_CONSENT_DENIED,
    );
  } catch {
    // In-memory consent still applies for this session if persistence fails.
  }
}

function deliver(event: AnalyticsEvent): void {
  try {
    const result = sink.send(event);
    if (result && typeof (result as Promise<void>).then === "function") {
      void (result as Promise<void>).catch(() => undefined);
    }
  } catch {
    // A sink failure must not break gameplay.
  }
}

/**
 * Record a typed online event. Dropped when consent is off, the name is
 * unknown, or the payload fails sanitization. PII keys never reach the sink.
 */
export function track<E extends OnlineAnalyticsEventName>(
  name: E,
  ...payload: AnalyticsPayload<E> extends EmptyAnalyticsPayload
    ? [payload?: AnalyticsPayload<E> | Record<string, unknown>]
    : [payload: AnalyticsPayload<E> | Record<string, unknown>]
): boolean {
  if (!consentGranted) return false;
  if (!isOnlineAnalyticsEventName(name)) return false;
  const sanitized = sanitizeAnalyticsPayload(name, payload[0] ?? {});
  if (!sanitized) return false;
  if (payloadContainsPii(sanitized)) return false;
  deliver({ name, payload: sanitized } as AnalyticsEvent);
  return true;
}

export function trackOnlineSignIn(method: OnlineSignInMethod): boolean {
  return track("online_sign_in", { method });
}

export function trackOnlineQueueJoined(): boolean {
  return track("online_queue_joined");
}

export function trackOnlineMatchFound(waitMs: number): boolean {
  return track("online_match_found", { waitMs });
}

export function trackOnlineMatchStarted(lobbySize: number): boolean {
  return track("online_match_started", { lobbySize });
}

export function trackOnlineReadyTimeoutKick(): boolean {
  return track("online_ready_timeout_kick");
}

export function trackOnlineMatchCompleted(): boolean {
  return track("online_match_completed");
}

export function trackOnlineMatchLeftEarly(): boolean {
  return track("online_match_left_early");
}

export function trackOnlineReportSent(): boolean {
  return track("online_report_sent");
}
