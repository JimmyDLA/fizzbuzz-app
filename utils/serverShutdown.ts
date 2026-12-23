/**
 * Server deploy notice. The Colyseus process broadcasts `server_shutting_down`
 * before it closes rooms so a player sees why the socket is about to drop.
 */

export const SERVER_SHUTTING_DOWN = "server_shutting_down";

export const SERVER_SHUTTING_DOWN_MESSAGE =
  "Server is restarting for an update. Please reconnect in a moment.";

export type ServerShuttingDownPayload = {
  message?: string;
  graceMs?: number;
};

export type ServerShuttingDownNotice = {
  message: string;
  graceMs: number | null;
};

function readGraceMs(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

/**
 * Parse `{ message?: string, graceMs?: number }`.
 * A missing or blank message uses the default restart copy.
 */
export function readServerShuttingDown(payload: unknown): ServerShuttingDownNotice {
  const record =
    payload != null && typeof payload === "object"
      ? (payload as ServerShuttingDownPayload)
      : {};
  const rawMessage = typeof record.message === "string" ? record.message.trim() : "";
  return {
    message: rawMessage || SERVER_SHUTTING_DOWN_MESSAGE,
    graceMs: readGraceMs(record.graceMs),
  };
}

/** Notice shown to the player after a `server_shutting_down` room message. */
export function serverShuttingDownNotice(payload: unknown): ServerShuttingDownNotice {
  return readServerShuttingDown(payload);
}
