/** Phases where a landed wheel still accepts Respin. The server ignores every other phase. */
const RESPIN_PHASES = new Set(["wheel", "chart"]);

export interface RespinPlayState {
  /**
   * Server `LobbyState.wheelLanded`.
   * `undefined` or `null` means the server did not send the field.
   */
  wheelLanded?: boolean | null;
  /** Room phase. Omitted only when the caller does not have one yet. */
  phase?: string;
}

/**
 * Whether Respin may be played.
 *
 * Enabled only when this round's wheel has landed (`wheelLanded === true`)
 * and `phase` is `wheel` or `chart`. Countdown, playing, and resolution stay
 * disabled even though the flag remains true through those phases.
 *
 * A missing or undefined `wheelLanded` is an older server that does not sync
 * the field. Treat that as today's behavior and leave the card enabled, so
 * this client does not lock Respin before that server change is deployed.
 * When `phase` is passed, today's chart/wheel window still applies.
 *
 * The rule does not look at the mode. 1v1, 2v2, Battle Royale, and betting
 * rounds share it. An earned-this-round lock is a separate dim on top.
 */
export function canPlayRespin(state: RespinPlayState): boolean {
  const landed = state.wheelLanded;
  const phase = state.phase;
  // Older server: the field is absent. Do not add a new lock.
  if (landed === undefined || landed === null) {
    if (phase === undefined) return true;
    return RESPIN_PHASES.has(phase);
  }
  return landed === true && phase !== undefined && RESPIN_PHASES.has(phase);
}

/**
 * `LobbyState.wheelLanded` when the server sent a boolean.
 * Null when the field is missing, so Respin keeps today's behavior.
 */
export function readWheelLanded(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}
