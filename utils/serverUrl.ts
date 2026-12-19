/**
 * Shared server host resolution. Colyseus and the auth HTTP client both
 * start from the same host so a device that can join a room can also sign in.
 *
 * Preview and production builds read `EXPO_PUBLIC_SERVER_URL`. Dev builds
 * (`__DEV__`) keep LAN auto-detection when that variable is unset.
 */

export const SERVER_PORT = 2567;

export const MISSING_SERVER_URL_MESSAGE =
  "This build has no server URL. Set EXPO_PUBLIC_SERVER_URL to the Colyseus server (for example wss://play.example.com) and rebuild.";

export const INVALID_SERVER_URL_MESSAGE =
  "EXPO_PUBLIC_SERVER_URL must be a wss://, https://, ws://, or http:// URL.";

export type ServerHostInput = {
  hostUri?: string | null;
  experienceUrl?: string | null;
  debuggerHost?: string | null;
  platform: string;
};

export type ResolveServerUrlsInput = ServerHostInput & {
  configuredUrl?: string | null;
  isDev: boolean;
};

export type ServerUrls = {
  /** Colyseus websocket origin, `ws://` or `wss://`. */
  socketUrl: string;
  /** Matching HTTP origin for REST and health, `http://` or `https://`. */
  httpUrl: string;
};

export class ServerUrlConfigError extends Error {
  readonly code: "SERVER_URL_MISSING" | "SERVER_URL_INVALID";

  constructor(
    message: string,
    code: "SERVER_URL_MISSING" | "SERVER_URL_INVALID" = "SERVER_URL_MISSING",
  ) {
    super(message);
    this.name = "ServerUrlConfigError";
    this.code = code;
  }
}

/** Same fallback order as the Colyseus client: manifest, experience, debugger, then localhost. */
export function resolveServerHost(input: ServerHostInput): string {
  const manifestHost = input.hostUri?.split(":")[0];
  const experienceHost = input.experienceUrl?.split("//")[1]?.split(":")[0];
  const debuggerHost = input.debuggerHost?.split(":")[0];
  const fallbackHost = input.platform === "android" ? "10.0.2.2" : "localhost";
  return manifestHost || experienceHost || debuggerHost || fallbackHost;
}

export function colyseusEndpointForHost(host: string, port: number = SERVER_PORT): string {
  return `ws://${host}:${port}`;
}

/**
 * Auth lives on the same process as Colyseus. Swap the websocket scheme
 * and keep the host, port, and any path.
 */
export function httpBaseFromSocketUrl(endpoint: string): string {
  const trimmed = endpoint.trim();
  let httpUrl = trimmed;
  if (trimmed.startsWith("wss://")) httpUrl = `https://${trimmed.slice("wss://".length)}`;
  else if (trimmed.startsWith("ws://")) httpUrl = `http://${trimmed.slice("ws://".length)}`;
  else if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    httpUrl = `http://${trimmed}`;
  }
  return httpUrl.replace(/\/+$/, "");
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function originPath(url: URL): string {
  const path = stripTrailingSlashes(url.pathname);
  return path === "/" ? "" : path;
}

/**
 * Turn a configured `EXPO_PUBLIC_SERVER_URL` into the Colyseus socket URL
 * and the matching HTTP URL. Trailing slashes are dropped. An explicit port
 * is kept. A standard `wss://` / `https://` host with no port stays on 443
 * and does not get `:2567` appended.
 */
export function parseConfiguredServerUrl(raw: string): ServerUrls {
  const trimmed = stripTrailingSlashes(raw.trim());
  if (!trimmed) {
    throw new ServerUrlConfigError(INVALID_SERVER_URL_MESSAGE, "SERVER_URL_INVALID");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ServerUrlConfigError(
      `${INVALID_SERVER_URL_MESSAGE} Got: ${trimmed}`,
      "SERVER_URL_INVALID",
    );
  }

  const protocol = parsed.protocol.toLowerCase();
  let socketScheme: "ws:" | "wss:";
  let httpScheme: "http:" | "https:";
  if (protocol === "wss:" || protocol === "https:") {
    socketScheme = "wss:";
    httpScheme = "https:";
  } else if (protocol === "ws:" || protocol === "http:") {
    socketScheme = "ws:";
    httpScheme = "http:";
  } else {
    throw new ServerUrlConfigError(
      `${INVALID_SERVER_URL_MESSAGE} Got: ${trimmed}`,
      "SERVER_URL_INVALID",
    );
  }

  if (!parsed.hostname) {
    throw new ServerUrlConfigError(
      `${INVALID_SERVER_URL_MESSAGE} Got: ${trimmed}`,
      "SERVER_URL_INVALID",
    );
  }

  const host = parsed.host;
  const path = originPath(parsed);
  return {
    socketUrl: `${socketScheme}//${host}${path}`,
    httpUrl: `${httpScheme}//${host}${path}`,
  };
}

/**
 * Resolve Colyseus and HTTP URLs for this build.
 * A non-empty `configuredUrl` always wins. When it is unset, dev builds
 * auto-detect the LAN host on port 2567. Preview and production builds
 * throw instead of falling back to localhost.
 */
export function resolveServerUrls(input: ResolveServerUrlsInput): ServerUrls {
  const configured =
    typeof input.configuredUrl === "string" ? input.configuredUrl.trim() : "";
  if (configured) {
    return parseConfiguredServerUrl(configured);
  }
  if (!input.isDev) {
    throw new ServerUrlConfigError(MISSING_SERVER_URL_MESSAGE, "SERVER_URL_MISSING");
  }
  const host = resolveServerHost(input);
  const socketUrl = colyseusEndpointForHost(host);
  return {
    socketUrl,
    httpUrl: httpBaseFromSocketUrl(socketUrl),
  };
}
