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
 * Whether Respin's Use button may send the card.
 *
 * The dock chip still opens the detail view when this is false. Use is
 * enabled only when this round's wheel has landed (`wheelLanded === true`)
 * and `phase` is `wheel` or `chart`. Countdown, playing, and resolution stay
 * disabled even though the flag remains true through those phases. A
 * replacement spin clears `wheelLanded`, so Use disables again until that
 * spin lands.
 *
 * A missing or undefined `wheelLanded` is an older server that does not sync
 * the field. Treat that as today's behavior and leave Use enabled, so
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
 * Fade used by the dock's other disabled RetroButton (wild-card Lock In).
 * Disabled Use uses the same value so it reads as inactive.
 */
export const RESPIN_USE_DISABLED_OPACITY = 0.5;

export interface RespinUseButton {
  /** Press does nothing: no room message, and the card stays in hand. */
  disabled: boolean;
  /** Same flag as `disabled`, for the button's accessibilityState. */
  accessibilityDisabled: boolean;
  /** 1 when Use can send; faded while it cannot. */
  opacity: number;
  /** True only when Use may call `use_card`. */
  sendsUse: boolean;
}

/**
 * Use in the Respin detail view.
 *
 * Call it with the latest lobby state on each render. Before the wheel
 * lands, and during a replacement spin, the chip still opens the view and
 * Use is disabled. After `wheelLanded` flips, the same view enables Use.
 * A server that omits `wheelLanded` leaves Use enabled on chart and wheel.
 */
export function respinUseButton(state: RespinPlayState): RespinUseButton {
  const sendsUse = canPlayRespin(state);
  return {
    disabled: !sendsUse,
    accessibilityDisabled: !sendsUse,
    opacity: sendsUse ? 1 : RESPIN_USE_DISABLED_OPACITY,
    sendsUse,
  };
}

/**
 * `LobbyState.wheelLanded` when the server sent a boolean.
 * Null when the field is missing, so Respin keeps today's behavior.
 */
export function readWheelLanded(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}
