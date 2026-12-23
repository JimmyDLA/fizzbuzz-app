/**
 * Account deletion HTTP client, Settings privacy / deletion page URLs,
 * and the local cleanup that follows a successful delete.
 * Google, Apple, and Email sessions only. There is no guest mode.
 */

import { SINGLE_SIGN_IN_ROUTE } from "./matchmaking";

export const ACCOUNT_PATH = "/api/account";
export const PRIVACY_PATH = "/privacy";
export const ACCOUNT_DELETION_PATH = "/account-deletion";

export const DELETE_ACCOUNT_LABEL = "Delete account";
export const PRIVACY_POLICY_LABEL = "Privacy Policy";
export const ACCOUNT_DELETION_LINK_LABEL = "Account Deletion";
export const DELETE_ACCOUNT_TITLE = "DELETE ACCOUNT";
export const DELETE_ACCOUNT_CONFIRM_LABEL = "DELETE MY ACCOUNT";
export const DELETE_ACCOUNT_BUSY_LABEL = "DELETING…";
export const DELETE_ACCOUNT_CANCEL_LABEL = "CANCEL";
export const DELETE_ACCOUNT_DONE_LABEL = "DONE";
export const ACCOUNT_DELETED_MESSAGE = "Your account was deleted.";
export const DELETE_ACCOUNT_EXPLANATION =
  "This permanently deletes your account, display name, stats, reports, and blocks. Shared match history is anonymized. This cannot be undone.";

export const DELETE_ACCOUNT_AUTH_MESSAGE = "Please sign in again";
export const DELETE_ACCOUNT_NETWORK_MESSAGE =
  "Could not delete your account. Check your connection and try again.";
export const DELETE_ACCOUNT_SERVER_MESSAGE = "Could not delete your account. Please try again.";
export const DELETE_ACCOUNT_LINK_MESSAGE = "Could not open that page. Check your connection and try again.";

const REQUEST_TIMEOUT_MS = 8000;

export type DeleteAccountResult = {
  deleted: true;
  appleRevoked: boolean;
};

export type AccountDeletionErrorCode = "UNAUTHORIZED" | "NETWORK" | "SERVER" | "REQUEST_FAILED";

export class AccountDeletionError extends Error {
  readonly code: AccountDeletionErrorCode;
  readonly status: number;

  constructor(code: AccountDeletionErrorCode, message: string, status: number) {
    super(message);
    this.name = "AccountDeletionError";
    this.code = code;
    this.status = status;
  }
}

export type AccountDeletionRequestOptions = {
  httpUrl?: string | null;
  accessToken?: string | null;
  appleRefreshToken?: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  getAccessToken?: () => Promise<string | null>;
  getAppleRefreshToken?: () => Promise<string | null>;
};

export type LegalPageUrlInput = {
  configuredUrl?: string | null;
  httpUrl?: string | null;
};

export type OpenLegalPageOptions = LegalPageUrlInput & {
  openUrl?: (url: string) => Promise<unknown> | unknown;
};

export type AccountDeletionSessionLike = {
  provider_refresh_token?: string | null;
  user?: {
    app_metadata?: { provider?: unknown } | null;
    identities?: { provider?: unknown }[] | null;
  } | null;
} | null;

export type CompleteAccountDeletionInput = {
  confirmed: boolean;
  pathname?: string | null;
  matchKind?: string | null;
  deleteAccount?: (options?: AccountDeletionRequestOptions) => Promise<DeleteAccountResult>;
  signOut?: () => Promise<unknown>;
  clearLocalOnlineState?: () => void | Promise<void>;
  disconnectOnline?: () => void | Promise<void>;
  requestOptions?: AccountDeletionRequestOptions;
};

export type CompleteAccountDeletionResult =
  | { ok: false; reason: "unconfirmed" }
  | { ok: false; reason: "error"; message: string }
  | { ok: true; nextRoute: typeof SINGLE_SIGN_IN_ROUTE | null; message: typeof ACCOUNT_DELETED_MESSAGE };

function trimUrl(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function readConfiguredPrivacyUrl(
  value: string | undefined = process.env.EXPO_PUBLIC_PRIVACY_URL,
): string {
  return trimUrl(value);
}

function readConfiguredAccountDeletionUrl(
  value: string | undefined = process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL,
): string {
  return trimUrl(value);
}

function resolveLegalPageUrl(
  configuredUrl: string,
  httpUrl: string | null | undefined,
  path: string,
): string | null {
  if (configuredUrl) return configuredUrl;
  const base = stripTrailingSlashes(trimUrl(httpUrl));
  return base ? `${base}${path}` : null;
}

/** Privacy Policy page. `EXPO_PUBLIC_PRIVACY_URL` wins over `${getServerHttpUrl()}/privacy`. */
export function privacyPolicyUrl(input: LegalPageUrlInput = {}): string | null {
  const configured =
    input.configuredUrl === undefined ? readConfiguredPrivacyUrl() : trimUrl(input.configuredUrl);
  return resolveLegalPageUrl(configured, input.httpUrl, PRIVACY_PATH);
}

/** Account Deletion page. `EXPO_PUBLIC_ACCOUNT_DELETION_URL` wins over `${getServerHttpUrl()}/account-deletion`. */
export function accountDeletionPageUrl(input: LegalPageUrlInput = {}): string | null {
  const configured =
    input.configuredUrl === undefined
      ? readConfiguredAccountDeletionUrl()
      : trimUrl(input.configuredUrl);
  return resolveLegalPageUrl(configured, input.httpUrl, ACCOUNT_DELETION_PATH);
}

export function deleteAccountErrorMessage(error: unknown): string {
  if (error instanceof AccountDeletionError) {
    if (error.status === 401 || error.code === "UNAUTHORIZED") return DELETE_ACCOUNT_AUTH_MESSAGE;
    if (error.message.trim()) return error.message;
    if (error.status >= 500) return DELETE_ACCOUNT_SERVER_MESSAGE;
  }
  return DELETE_ACCOUNT_NETWORK_MESSAGE;
}

export function appleRefreshTokenFromSession(session: AccountDeletionSessionLike): string | null {
  if (!session) return null;
  const metadataProvider = session.user?.app_metadata?.provider;
  const identityProvider = session.user?.identities?.[0]?.provider;
  const provider =
    metadataProvider === "apple" || identityProvider === "apple"
      ? "apple"
      : typeof metadataProvider === "string"
        ? metadataProvider
        : typeof identityProvider === "string"
          ? identityProvider
          : null;
  if (provider !== "apple") return null;
  const token = typeof session.provider_refresh_token === "string" ? session.provider_refresh_token.trim() : "";
  return token || null;
}

export function showsDeleteAccount(signedIn: boolean): boolean {
  return signedIn === true;
}

/**
 * After deletion, leave signed-in online screens. Party screens stay put
 * because they do not require an account.
 */
export function accountDeletionExitRoute(input: {
  pathname?: string | null;
  matchKind?: string | null;
}): typeof SINGLE_SIGN_IN_ROUTE | null {
  const pathname = typeof input.pathname === "string" ? input.pathname : "";
  if (pathname.startsWith("/single") && pathname !== SINGLE_SIGN_IN_ROUTE) {
    return SINGLE_SIGN_IN_ROUTE;
  }
  if (input.matchKind === "online") return SINGLE_SIGN_IN_ROUTE;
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

async function defaultAppleRefreshToken(): Promise<string | null> {
  try {
    const { getSupabaseClient, isSupabaseConfigured } = await import("../lib/supabase");
    if (!isSupabaseConfigured()) return null;
    const { data } = await getSupabaseClient().auth.getSession();
    return appleRefreshTokenFromSession(data.session);
  } catch {
    return null;
  }
}

async function defaultOpenUrl(url: string): Promise<unknown> {
  const { Linking } = await import("react-native");
  return Linking.openURL(url);
}

async function defaultSignOut(): Promise<unknown> {
  const { authSession } = await import("../store/authSession");
  return authSession.signOut();
}

async function defaultClearLocalOnlineState(): Promise<void> {
  try {
    const { clearBlockedUserIds } = await import("./blockedUsers");
    clearBlockedUserIds();
  } catch {
    // Sign-out still proceeds so a cache miss cannot trap the player.
  }
}

async function defaultDisconnectOnline(): Promise<void> {
  try {
    const { colyseusService } = await import("../store/colyseusService");
    colyseusService.disconnect();
  } catch {
    // Local cleanup still continues if the room socket is already gone.
  }
}

export async function openLegalPage(
  url: string | null,
  openUrl: (url: string) => Promise<unknown> | unknown = defaultOpenUrl,
): Promise<void> {
  if (!url) {
    throw new AccountDeletionError("NETWORK", DELETE_ACCOUNT_LINK_MESSAGE, 0);
  }
  try {
    await openUrl(url);
  } catch {
    throw new AccountDeletionError("NETWORK", DELETE_ACCOUNT_LINK_MESSAGE, 0);
  }
}

export async function openPrivacyPolicy(options: OpenLegalPageOptions = {}): Promise<string> {
  const httpUrl = options.httpUrl === undefined ? await defaultHttpUrl() : options.httpUrl;
  const url = privacyPolicyUrl({ configuredUrl: options.configuredUrl, httpUrl });
  await openLegalPage(url, options.openUrl ?? defaultOpenUrl);
  return url as string;
}

export async function openAccountDeletionPage(options: OpenLegalPageOptions = {}): Promise<string> {
  const httpUrl = options.httpUrl === undefined ? await defaultHttpUrl() : options.httpUrl;
  const url = accountDeletionPageUrl({ configuredUrl: options.configuredUrl, httpUrl });
  await openLegalPage(url, options.openUrl ?? defaultOpenUrl);
  return url as string;
}

export async function deleteAccount(
  options: AccountDeletionRequestOptions = {},
): Promise<DeleteAccountResult> {
  const resolvedUrl = options.httpUrl === undefined ? await defaultHttpUrl() : options.httpUrl;
  const httpUrl = stripTrailingSlashes(trimUrl(resolvedUrl));
  if (!httpUrl) {
    throw new AccountDeletionError("NETWORK", DELETE_ACCOUNT_NETWORK_MESSAGE, 0);
  }

  const accessToken =
    (typeof options.accessToken === "string" && options.accessToken.trim()) ||
    (await (options.getAccessToken ?? defaultAccessToken)()) ||
    "";
  if (!accessToken) {
    throw new AccountDeletionError("UNAUTHORIZED", DELETE_ACCOUNT_AUTH_MESSAGE, 401);
  }

  const appleRefreshToken =
    options.appleRefreshToken === undefined
      ? await (options.getAppleRefreshToken ?? defaultAppleRefreshToken)()
      : typeof options.appleRefreshToken === "string"
        ? options.appleRefreshToken.trim() || null
        : null;

  const body = appleRefreshToken ? JSON.stringify({ appleRefreshToken }) : undefined;
  let response: Response;
  try {
    response = await fetchWithTimeout(
      options.fetchImpl ?? fetch,
      `${httpUrl}${ACCOUNT_PATH}`,
      {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body } : {}),
      },
      options.timeoutMs ?? REQUEST_TIMEOUT_MS,
    );
  } catch {
    throw new AccountDeletionError("NETWORK", DELETE_ACCOUNT_NETWORK_MESSAGE, 0);
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (response.status === 401) {
    throw new AccountDeletionError(
      "UNAUTHORIZED",
      readErrorMessage(parsed, DELETE_ACCOUNT_AUTH_MESSAGE),
      401,
    );
  }
  if (response.status < 200 || response.status >= 300) {
    const fallback = response.status >= 500 ? DELETE_ACCOUNT_SERVER_MESSAGE : DELETE_ACCOUNT_NETWORK_MESSAGE;
    throw new AccountDeletionError(
      response.status >= 500 ? "SERVER" : "REQUEST_FAILED",
      readErrorMessage(parsed, fallback),
      response.status,
    );
  }

  const record = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  return {
    deleted: true,
    appleRevoked: record.appleRevoked === true,
  };
}

/**
 * Runs only after the Settings confirmation step. On success it signs out,
 * clears local online caches, and reports where to navigate.
 */
export async function completeAccountDeletion(
  input: CompleteAccountDeletionInput,
): Promise<CompleteAccountDeletionResult> {
  if (!input.confirmed) {
    return { ok: false, reason: "unconfirmed" };
  }

  try {
    await (input.deleteAccount ?? deleteAccount)(input.requestOptions);
  } catch (error) {
    return { ok: false, reason: "error", message: deleteAccountErrorMessage(error) };
  }

  try {
    await (input.disconnectOnline ?? defaultDisconnectOnline)();
  } catch {
    // Local cleanup still continues if the room socket is already gone.
  }
  try {
    await (input.clearLocalOnlineState ?? defaultClearLocalOnlineState)();
  } catch {
    // Sign-out still proceeds so a cache miss cannot trap the player.
  }
  try {
    await (input.signOut ?? defaultSignOut)();
  } catch {
    // The server already deleted the account; local session cleanup still finishes.
  }

  return {
    ok: true,
    nextRoute: accountDeletionExitRoute({
      pathname: input.pathname,
      matchKind: input.matchKind,
    }),
    message: ACCOUNT_DELETED_MESSAGE,
  };
}
