import {
  ACCOUNT_DELETED_MESSAGE,
  ACCOUNT_DELETION_PATH,
  ACCOUNT_PATH,
  AccountDeletionError,
  DELETE_ACCOUNT_AUTH_MESSAGE,
  DELETE_ACCOUNT_NETWORK_MESSAGE,
  DELETE_ACCOUNT_SERVER_MESSAGE,
  PRIVACY_PATH,
  accountDeletionExitRoute,
  accountDeletionPageUrl,
  appleRefreshTokenFromSession,
  completeAccountDeletion,
  deleteAccount,
  deleteAccountErrorMessage,
  openAccountDeletionPage,
  openPrivacyPolicy,
  privacyPolicyUrl,
  showsDeleteAccount,
} from "./accountDeletion";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

type Call = { url: string; init: RequestInit };

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function fakeFetch(handler: (url: string, init: RequestInit) => { status: number; body: unknown } | never): {
  fetchImpl: typeof fetch;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const result = handler(String(url), init ?? {});
    return jsonResponse(result.status, result.body);
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const options = (fetchImpl: typeof fetch) => ({
  httpUrl: "https://play.example.com",
  accessToken: "token-1",
  appleRefreshToken: null as string | null,
  fetchImpl,
});

async function run(): Promise<void> {
  assertEqual(
    privacyPolicyUrl({ httpUrl: "https://play.example.com/" }),
    `https://play.example.com${PRIVACY_PATH}`,
    "privacy url falls back to the server origin",
  );
  assertEqual(
    privacyPolicyUrl({
      configuredUrl: " https://legal.example.com/privacy ",
      httpUrl: "https://play.example.com",
    }),
    "https://legal.example.com/privacy",
    "privacy override wins",
  );
  assertEqual(
    accountDeletionPageUrl({ httpUrl: "https://play.example.com" }),
    `https://play.example.com${ACCOUNT_DELETION_PATH}`,
    "account deletion url falls back to the server origin",
  );
  assertEqual(
    accountDeletionPageUrl({
      configuredUrl: "https://legal.example.com/delete",
      httpUrl: "https://play.example.com",
    }),
    "https://legal.example.com/delete",
    "account deletion override wins",
  );
  assertEqual(privacyPolicyUrl({ httpUrl: null }), null, "missing server url yields no privacy page");
  assertEqual(showsDeleteAccount(false), false, "signed-out hides delete account");
  assertEqual(showsDeleteAccount(true), true, "signed-in shows delete account");
  assertEqual(
    accountDeletionExitRoute({ pathname: "/single/home" }),
    "/single",
    "online home leaves for sign-in",
  );
  assertEqual(
    accountDeletionExitRoute({ pathname: "/chart", matchKind: "online" }),
    "/single",
    "online match leaves for sign-in",
  );
  assertEqual(
    accountDeletionExitRoute({ pathname: "/chart", matchKind: "party" }),
    null,
    "party screens stay put",
  );
  assertEqual(
    appleRefreshTokenFromSession({
      provider_refresh_token: " apple-refresh ",
      user: { app_metadata: { provider: "apple" } },
    }),
    "apple-refresh",
    "apple sessions expose the provider refresh token",
  );
  assertEqual(
    appleRefreshTokenFromSession({
      provider_refresh_token: "google-refresh",
      user: { app_metadata: { provider: "google" } },
    }),
    null,
    "google sessions do not send an apple refresh token",
  );

  const opened: string[] = [];
  const privacyOpened = await openPrivacyPolicy({
    httpUrl: "https://play.example.com",
    configuredUrl: "",
    openUrl: (url) => {
      opened.push(url);
    },
  });
  assertEqual(privacyOpened, "https://play.example.com/privacy", "openPrivacyPolicy uses the server privacy path");
  const deletionOpened = await openAccountDeletionPage({
    httpUrl: "https://play.example.com",
    configuredUrl: "https://legal.example.com/account-deletion",
    openUrl: (url) => {
      opened.push(url);
    },
  });
  assertEqual(
    deletionOpened,
    "https://legal.example.com/account-deletion",
    "openAccountDeletionPage honors the override",
  );
  assertEqual(opened.join(","), "https://play.example.com/privacy,https://legal.example.com/account-deletion", "legal pages open the resolved urls");

  const success = fakeFetch(() => ({ status: 200, body: { deleted: true, appleRevoked: false } }));
  const deleted = await deleteAccount(options(success.fetchImpl));
  assertEqual(deleted.deleted, true, "deleteAccount reports deleted");
  assertEqual(deleted.appleRevoked, false, "deleteAccount reports appleRevoked");
  assertEqual(success.calls[0]?.init.method, "DELETE", "deleteAccount uses DELETE");
  assert(String(success.calls[0]?.url).endsWith(ACCOUNT_PATH), "deleteAccount hits /api/account");
  assertEqual(
    (success.calls[0]?.init.headers as Record<string, string>).Authorization,
    "Bearer token-1",
    "deleteAccount sends the session token",
  );
  assertEqual(success.calls[0]?.init.body, undefined, "deleteAccount omits a body without an apple token");

  const apple = fakeFetch(() => ({ status: 200, body: { deleted: true, appleRevoked: true } }));
  const appleDeleted = await deleteAccount({
    ...options(apple.fetchImpl),
    appleRefreshToken: "apple-refresh",
  });
  assertEqual(appleDeleted.appleRevoked, true, "apple revoke flag is returned");
  assertEqual(
    JSON.parse(String(apple.calls[0]?.init.body)).appleRefreshToken,
    "apple-refresh",
    "apple refresh token is sent when present",
  );

  const unauthorized = fakeFetch(() => ({ status: 401, body: { error: "UNAUTHORIZED" } }));
  try {
    await deleteAccount(options(unauthorized.fetchImpl));
    throw new Error("401 should throw");
  } catch (error) {
    assert(error instanceof AccountDeletionError, "401 throws AccountDeletionError");
    assertEqual((error as AccountDeletionError).status, 401, "401 status");
    assertEqual((error as AccountDeletionError).code, "UNAUTHORIZED", "401 code");
    assertEqual(deleteAccountErrorMessage(error), DELETE_ACCOUNT_AUTH_MESSAGE, "401 uses the sign-in message");
  }

  const server = fakeFetch(() => ({ status: 503, body: { message: "wipe failed" } }));
  try {
    await deleteAccount(options(server.fetchImpl));
    throw new Error("503 should throw");
  } catch (error) {
    assert(error instanceof AccountDeletionError, "503 throws AccountDeletionError");
    assertEqual((error as AccountDeletionError).status, 503, "503 status");
    assertEqual((error as AccountDeletionError).code, "SERVER", "503 code");
    assertEqual(deleteAccountErrorMessage(error), "wipe failed", "server message is kept");
  }

  const serverBlank = fakeFetch(() => ({ status: 500, body: {} }));
  try {
    await deleteAccount(options(serverBlank.fetchImpl));
    throw new Error("500 should throw");
  } catch (error) {
    assertEqual(deleteAccountErrorMessage(error), DELETE_ACCOUNT_SERVER_MESSAGE, "blank 5xx uses the server fallback");
  }

  const networkFetch = (async () => {
    throw new Error("offline");
  }) as typeof fetch;
  try {
    await deleteAccount(options(networkFetch));
    throw new Error("network failure should throw");
  } catch (error) {
    assert(error instanceof AccountDeletionError, "network throws AccountDeletionError");
    assertEqual((error as AccountDeletionError).code, "NETWORK", "network code");
    assertEqual((error as AccountDeletionError).status, 0, "network status");
    assertEqual(deleteAccountErrorMessage(error), DELETE_ACCOUNT_NETWORK_MESSAGE, "network uses the connection message");
  }

  try {
    await deleteAccount({ httpUrl: "https://play.example.com", accessToken: "", appleRefreshToken: null });
    throw new Error("missing token should throw");
  } catch (error) {
    assertEqual((error as AccountDeletionError).status, 401, "missing token is unauthorized");
  }

  let deleteCalls = 0;
  let signOutCalls = 0;
  let cleared = 0;
  let disconnected = 0;
  const unconfirmed = await completeAccountDeletion({
    confirmed: false,
    deleteAccount: async () => {
      deleteCalls += 1;
      return { deleted: true, appleRevoked: false };
    },
    signOut: async () => {
      signOutCalls += 1;
    },
    clearLocalOnlineState: () => {
      cleared += 1;
    },
    disconnectOnline: () => {
      disconnected += 1;
    },
  });
  assertEqual(unconfirmed.ok, false, "unconfirmed deletion does not succeed");
  assertEqual(unconfirmed.ok === false && unconfirmed.reason, "unconfirmed", "unconfirmed reason");
  assertEqual(deleteCalls, 0, "unconfirmed deletion does not call the API");
  assertEqual(signOutCalls, 0, "unconfirmed deletion does not sign out");

  const completed = await completeAccountDeletion({
    confirmed: true,
    pathname: "/single/home",
    deleteAccount: async () => {
      deleteCalls += 1;
      return { deleted: true, appleRevoked: false };
    },
    signOut: async () => {
      signOutCalls += 1;
    },
    clearLocalOnlineState: () => {
      cleared += 1;
    },
    disconnectOnline: () => {
      disconnected += 1;
    },
  });
  assertEqual(completed.ok, true, "confirmed deletion succeeds");
  assertEqual(completed.ok === true && completed.nextRoute, "/single", "success leaves online screens");
  assertEqual(completed.ok === true && completed.message, ACCOUNT_DELETED_MESSAGE, "success message");
  assertEqual(deleteCalls, 1, "confirm calls deleteAccount");
  assertEqual(signOutCalls, 1, "confirm signs out locally");
  assertEqual(cleared, 1, "confirm clears local online state");
  assertEqual(disconnected, 1, "confirm disconnects the online room");

  const failed = await completeAccountDeletion({
    confirmed: true,
    deleteAccount: async () => {
      throw new AccountDeletionError("SERVER", DELETE_ACCOUNT_SERVER_MESSAGE, 503);
    },
    signOut: async () => {
      signOutCalls += 1;
    },
    clearLocalOnlineState: () => {
      cleared += 1;
    },
  });
  assertEqual(failed.ok, false, "failed deletion stays signed in");
  assertEqual(failed.ok === false && failed.reason, "error", "failed deletion reports error");
  assertEqual(
    failed.ok === false && failed.reason === "error" && failed.message,
    DELETE_ACCOUNT_SERVER_MESSAGE,
    "failed deletion keeps the error message",
  );
  assertEqual(signOutCalls, 1, "failed deletion does not sign out");
  assertEqual(cleared, 1, "failed deletion does not clear local state");

  console.log("accountDeletion.test.ts passed");
}

void run();
