/**
 * Shared server host resolution. Colyseus and the auth HTTP client both
 * start from the same host so a device that can join a room can also sign in.
 */

export const SERVER_PORT = 2567;

export type ServerHostInput = {
  hostUri?: string | null;
  experienceUrl?: string | null;
  debuggerHost?: string | null;
  platform: string;
};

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
