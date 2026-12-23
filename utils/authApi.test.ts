import { AuthRequestError } from "./authApi";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

const error = new AuthRequestError("INVALID_CREDENTIALS", "Email or password is incorrect.", 401);
assertEqual(error.name, "AuthRequestError", "error name");
assertEqual(error.code, "INVALID_CREDENTIALS", "error code");
assertEqual(error.status, 401, "error status");
assertEqual(error.message, "Email or password is incorrect.", "error message");
assertEqual(error instanceof Error, true, "error is an Error");

console.log("authApi.test.ts passed");
