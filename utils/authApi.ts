/**
 * Shared Single Player auth types and errors.
 * Sign-in itself goes through Supabase Auth (`utils/supabaseAuth.ts`).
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
  | "EMAIL_NOT_CONFIRMED"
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

