import { AuthRequestError, createAuthClient, type AuthUser } from "./authApi";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) throw new Error(`${label}: expected ${right}, got ${left}`);
}

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function mockFetch(handler: (call: Call) => { status: number; body?: unknown }) {
  const calls: Call[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    const raw = init?.headers;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [key, value] of Object.entries(raw as Record<string, string>)) {
        headers[key] = value;
      }
    }
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const call = { url, method: init?.method ?? "GET", headers, body };
    calls.push(call);
    const result = handler(call);
    return {
      status: result.status,
      ok: result.status >= 200 && result.status < 300,
      text: async () => (result.body === undefined ? "" : JSON.stringify(result.body)),
    } as Response;
  };
  return { fetchImpl, calls };
}

const user: AuthUser = { id: "user-1", email: "player@example.com", provider: "email" };

async function expectError(
  run: () => Promise<unknown>,
  code: string,
  status: number,
  label: string,
): Promise<void> {
  try {
    await run();
  } catch (error) {
    if (!(error instanceof AuthRequestError)) throw new Error(`${label}: not an AuthRequestError`);
    assertEqual(error.code, code, `${label} code`);
    assertEqual(error.status, status, `${label} status`);
    return;
  }
  throw new Error(`${label}: expected an error`);
}

async function main(): Promise<void> {
  const happy = mockFetch((call) => {
    if (call.url.endsWith("/auth/signup")) {
      return { status: 201, body: { token: "signup-token", user } };
    }
    if (call.url.endsWith("/auth/login")) {
      return { status: 200, body: { token: "login-token", user } };
    }
    if (call.url.endsWith("/auth/google")) {
      return {
        status: 200,
        body: { token: "google-token", user: { ...user, provider: "google" } },
      };
    }
    if (call.url.endsWith("/auth/apple")) {
      return {
        status: 200,
        body: { token: "apple-token", user: { ...user, email: null, provider: "apple" } },
      };
    }
    if (call.url.endsWith("/auth/forgot-password")) {
      return { status: 200, body: { message: "Check your email for a reset link." } };
    }
    if (call.url.endsWith("/auth/reset-password")) {
      return { status: 200, body: { message: "Password updated." } };
    }
    if (call.url.endsWith("/auth/me")) {
      return { status: 200, body: { user } };
    }
    if (call.url.endsWith("/auth/logout")) return { status: 204 };
    return { status: 500, body: { error: "INTERNAL", message: "Something went wrong." } };
  });

  const client = createAuthClient({
    baseUrl: "http://localhost:2567/",
    fetch: happy.fetchImpl,
  });

  const signedUp = await client.signup({ email: "player@example.com", password: "long-enough" });
  assertEqual(signedUp.token, "signup-token", "signup token");
  assertDeepEqual(happy.calls[0].body, { email: "player@example.com", password: "long-enough" }, "signup body");
  assertEqual(happy.calls[0].headers["Content-Type"], "application/json", "signup content type");
  assertEqual(happy.calls[0].method, "POST", "signup method");
  assertEqual(happy.calls[0].url, "http://localhost:2567/auth/signup", "signup url");

  const loggedIn = await client.login({ email: "player@example.com", password: "long-enough" });
  assertEqual(loggedIn.token, "login-token", "login token");

  const google = await client.google({ idToken: "google-id" });
  assertEqual(google.user.provider, "google", "google provider");
  assertDeepEqual(happy.calls[2].body, { idToken: "google-id" }, "google body");

  const apple = await client.apple({
    identityToken: "apple-id",
    email: "  ",
    fullName: { givenName: "Ada", familyName: null },
  });
  assertEqual(apple.user.email, null, "apple email can be null");
  assertDeepEqual(
    happy.calls[3].body,
    { identityToken: "apple-id", fullName: { givenName: "Ada" } },
    "apple omits blank email and null name parts",
  );

  const forgot = await client.forgotPassword({ email: "missing@example.com" });
  assertEqual(forgot.message, "Check your email for a reset link.", "forgot message");

  const reset = await client.resetPassword({ token: "reset-token", password: "new-password" });
  assertEqual(reset.message, "Password updated.", "reset message");

  const me = await client.me("session-token");
  assertEqual(me.id, user.id, "me id");
  assertEqual(happy.calls[6].headers.Authorization, "Bearer session-token", "me bearer");
  assertEqual(happy.calls[6].headers["Content-Type"], undefined, "me has no json body header");

  await client.logout("session-token");
  assertEqual(happy.calls[7].method, "POST", "logout method");
  assertEqual(happy.calls[7].headers.Authorization, "Bearer session-token", "logout bearer");
  assertEqual(happy.calls[7].body, undefined, "logout has no body");

  const errors = createAuthClient({
    baseUrl: "http://localhost:2567",
    fetch: async (_url, init) => {
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
      const path = String(_url);
      const table: Record<string, { status: number; body: unknown }> = {
        signup: { status: 409, body: { error: "EMAIL_EXISTS", message: "That email already has an account." } },
        login: { status: 401, body: { error: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } },
        google: { status: 503, body: { error: "PROVIDER_NOT_CONFIGURED", message: "Google sign-in is not configured on the server." } },
        short: { status: 400, body: { error: "PASSWORD_TOO_SHORT", message: "Use at least 8 characters." } },
        email: { status: 400, body: { error: "INVALID_EMAIL", message: "Enter a valid email address." } },
        me: { status: 401, body: { error: "UNAUTHORIZED", message: "Unauthorized." } },
      };
      let key = "signup";
      if (path.endsWith("/auth/login")) key = "login";
      else if (path.endsWith("/auth/google")) key = "google";
      else if (path.endsWith("/auth/forgot-password")) key = "email";
      else if (path.endsWith("/auth/me")) key = "me";
      else if (body.password === "short") key = "short";
      const result = table[key];
      return {
        status: result.status,
        ok: false,
        text: async () => JSON.stringify(result.body),
      } as Response;
    },
  });

  await expectError(
    () => errors.signup({ email: "player@example.com", password: "long-enough" }),
    "EMAIL_EXISTS",
    409,
    "email exists",
  );
  await expectError(
    () => errors.login({ email: "player@example.com", password: "nope" }),
    "INVALID_CREDENTIALS",
    401,
    "bad credentials",
  );
  const credentials = await errors.login({ email: "player@example.com", password: "nope" }).catch((error) => error);
  assertEqual(credentials.message, "Email or password is incorrect.", "credentials copy");
  await expectError(
    () => errors.google({ idToken: "bad" }),
    "PROVIDER_NOT_CONFIGURED",
    503,
    "google unconfigured",
  );
  await expectError(
    () => errors.signup({ email: "player@example.com", password: "short" }),
    "PASSWORD_TOO_SHORT",
    400,
    "short password",
  );
  await expectError(
    () => errors.forgotPassword({ email: "nope" }),
    "INVALID_EMAIL",
    400,
    "bad forgot email",
  );
  await expectError(() => errors.me("nope"), "UNAUTHORIZED", 401, "me unauthorized");

  const offline = createAuthClient({
    baseUrl: "http://localhost:2567",
    fetch: async () => {
      throw new Error("offline");
    },
  });
  await expectError(
    () => offline.login({ email: "player@example.com", password: "long-enough" }),
    "NETWORK",
    0,
    "offline",
  );

  console.log("authApi.test.ts passed");
}

void main();
