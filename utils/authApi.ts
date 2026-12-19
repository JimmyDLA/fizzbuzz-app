/**
 * Single-player auth REST client.
 * Mirrors fizzbuzz-server `POST/GET /auth/*` (server PR #43).
 */

export type AuthProvider = "email" | "google" | "apple";

export type AuthUser = {
  id: string;
  email: string | null;
  provider: AuthProvider;
};

export type AuthTokenResponse = {
  token: string;
  user: AuthUser;
};

export type AuthErrorCode =
  | "INVALID_EMAIL"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "EMAIL_EXISTS"
  | "INVALID_CREDENTIALS"
  | "INVALID_TOKEN"
  | "PROVIDER_NOT_CONFIGURED"
  | "PROVIDER_UNAVAILABLE"
  | "INVALID_OR_EXPIRED_TOKEN"
  | "UNAUTHORIZED"
  | "NETWORK"
  | "UNKNOWN";

export class AuthRequestError extends Error {
  readonly code: AuthErrorCode;
  readonly status: number;

  constructor(code: AuthErrorCode, message: string, status: number) {
    super(message);
    this.name = "AuthRequestError";
    this.code = code;
    this.status = status;
  }
}

export type AppleFullName = {
  givenName?: string | null;
  familyName?: string | null;
};

export type AuthClient = {
  signup(input: { email: string; password: string }): Promise<AuthTokenResponse>;
  login(input: { email: string; password: string }): Promise<AuthTokenResponse>;
  google(input: { idToken: string }): Promise<AuthTokenResponse>;
  apple(input: {
    identityToken: string;
    email?: string | null;
    fullName?: AppleFullName | string | null;
  }): Promise<AuthTokenResponse>;
  forgotPassword(input: { email: string }): Promise<{ message: string }>;
  resetPassword(input: { token: string; password: string }): Promise<{ message: string }>;
  me(token: string): Promise<AuthUser>;
  logout(token: string): Promise<void>;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const KNOWN_CODES: ReadonlySet<string> = new Set([
  "INVALID_EMAIL",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "EMAIL_EXISTS",
  "INVALID_CREDENTIALS",
  "INVALID_TOKEN",
  "PROVIDER_NOT_CONFIGURED",
  "PROVIDER_UNAVAILABLE",
  "INVALID_OR_EXPIRED_TOKEN",
  "UNAUTHORIZED",
]);

function isProvider(value: unknown): value is AuthProvider {
  return value === "email" || value === "google" || value === "apple";
}

function readUser(value: unknown): AuthUser {
  if (!value || typeof value !== "object") {
    throw new AuthRequestError("UNKNOWN", "Something went wrong.", 0);
  }
  const record = value as { id?: unknown; email?: unknown; provider?: unknown };
  if (typeof record.id !== "string" || !record.id || !isProvider(record.provider)) {
    throw new AuthRequestError("UNKNOWN", "Something went wrong.", 0);
  }
  const email = typeof record.email === "string" ? record.email : null;
  return { id: record.id, email, provider: record.provider };
}

function readTokenResponse(value: unknown): AuthTokenResponse {
  if (!value || typeof value !== "object") {
    throw new AuthRequestError("UNKNOWN", "Something went wrong.", 0);
  }
  const record = value as { token?: unknown; user?: unknown };
  if (typeof record.token !== "string" || !record.token) {
    throw new AuthRequestError("UNKNOWN", "Something went wrong.", 0);
  }
  return { token: record.token, user: readUser(record.user) };
}

async function readBody(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
  } catch {
    // Non-JSON bodies become an unknown error below.
  }
  return {};
}

export function createAuthClient(options: { baseUrl: string; fetch?: FetchLike }): AuthClient {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const fetchImpl = options.fetch ?? fetch;

  async function send(
    path: string,
    init: { method: string; token?: string; body?: unknown },
  ): Promise<{ status: number; body: Record<string, unknown> }> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    if (init.token) headers.Authorization = `Bearer ${init.token}`;

    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
    } catch {
      throw new AuthRequestError(
        "NETWORK",
        "Couldn't sign in. Check your connection and try again.",
        0,
      );
    }

    if (response.status === 204) return { status: 204, body: {} };
    const body = await readBody(response);
    if (response.ok) return { status: response.status, body };

    const rawCode = typeof body.error === "string" ? body.error : "UNKNOWN";
    const code = (KNOWN_CODES.has(rawCode) ? rawCode : "UNKNOWN") as AuthErrorCode;
    const message =
      typeof body.message === "string" && body.message
        ? body.message
        : "Something went wrong.";
    throw new AuthRequestError(code, message, response.status);
  }

  return {
    async signup(input) {
      const { body } = await send("/auth/signup", { method: "POST", body: input });
      return readTokenResponse(body);
    },
    async login(input) {
      const { body } = await send("/auth/login", { method: "POST", body: input });
      return readTokenResponse(body);
    },
    async google(input) {
      const { body } = await send("/auth/google", { method: "POST", body: { idToken: input.idToken } });
      return readTokenResponse(body);
    },
    async apple(input) {
      const payload: {
        identityToken: string;
        email?: string;
        fullName?: AppleFullName | string;
      } = { identityToken: input.identityToken };
      if (typeof input.email === "string" && input.email.trim()) payload.email = input.email;
      if (typeof input.fullName === "string" && input.fullName.trim()) {
        payload.fullName = input.fullName;
      } else if (input.fullName && typeof input.fullName === "object") {
        const givenName = input.fullName.givenName ?? undefined;
        const familyName = input.fullName.familyName ?? undefined;
        if (givenName || familyName) payload.fullName = { givenName, familyName };
      }
      const { body } = await send("/auth/apple", { method: "POST", body: payload });
      return readTokenResponse(body);
    },
    async forgotPassword(input) {
      const { body } = await send("/auth/forgot-password", { method: "POST", body: input });
      const message = typeof body.message === "string" ? body.message : "";
      return { message };
    },
    async resetPassword(input) {
      const { body } = await send("/auth/reset-password", { method: "POST", body: input });
      const message = typeof body.message === "string" ? body.message : "";
      return { message };
    },
    async me(token) {
      const { body } = await send("/auth/me", { method: "GET", token });
      if (body.user) return readUser(body.user);
      return readUser(body);
    },
    async logout(token) {
      await send("/auth/logout", { method: "POST", token });
    },
  };
}
