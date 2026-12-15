/**
 * Simon Says center cue.
 *
 * Multiplayer renders the synced `gameData.phase` only. There is no extra
 * message and no client-side GO timer: `watch` is WATCH, `go` is GO, and
 * `input` is the countdown. `LobbyState.timer` counts only during `input`.
 * During `watch` and `go` the server holds that timer so the room clock
 * cannot expire the match, and the circle must ignore it. After the window
 * the room clock keeps subtracting until it is below -1, so the synced
 * value can be -1 or -2 while `phase` is still `input`. The circle holds
 * at 0 until the phase changes.
 *
 * Taps are sent while the phase is `go` or `input`, from the moment GO is
 * shown through the countdown. `watch` and an unknown phase send nothing.
 * The server counts a tap in either open phase. 1v1, 2v2, and BR share this gate.
 *
 * A server that is not sending `phase` yet (or sends a value this client
 * does not know) keeps today's circle: the countdown was drawn only while
 * `phase === "input"`, and taps were ignored otherwise. An older server that
 * still sends `watch` and `input` but never `go` shows WATCH, then the
 * countdown, and still accepts taps during `input`.
 *
 * Practice is app-local. Playback ends in `go` for `SIMON_GO_PHASE_MS`.
 * Taps count from that GO onward. The beat is added in front of the input
 * window, which still opens at the full local length, and progress made
 * during GO is kept when the countdown starts.
 */

/** Matches the server `GO_PHASE_MS`. Practice holds GO for the same beat. */
export const SIMON_GO_PHASE_MS = 800;

/**
 * Practice input window, in whole seconds. The GO beat is added in front of
 * this window, so the countdown still starts at this length.
 */
export const SIMON_PRACTICE_INPUT_SECONDS = 10;

/** Outer diameter of the center circle, in points. */
export const SIMON_CENTER_DIAMETER = 86;
/** Border drawn inside that diameter. */
export const SIMON_CENTER_BORDER = 6;
/** Gap between the cue and the inner edge of the border. */
export const SIMON_CENTER_TEXT_INSET = 4;

/** Usable width for the cue. The circle is this size on an iPhone SE too. */
export const SIMON_CENTER_TEXT_WIDTH =
  SIMON_CENTER_DIAMETER - SIMON_CENTER_BORDER * 2 - SIMON_CENTER_TEXT_INSET * 2;

/**
 * Smallest label size that stays readable in the circle. `adjustsFontSizeToFit`
 * may shrink toward this, and no further.
 */
export const SIMON_CENTER_LABEL_MIN_FONT = 13;

/** Today's countdown size (`text-3xl`). One or two digits fit the circle. */
export const SIMON_CENTER_COUNTDOWN_FONT = 30;

/**
 * Advance of one font-black capital, as a fraction of the font size.
 * Heavy capitals are wider than body text; 0.8 keeps WATCH inside the circle
 * even before `adjustsFontSizeToFit` trims a wider system font.
 */
const CAP_WIDTH_RATIO = 0.8;

export type SimonCenterCue =
  | { kind: "label"; text: "WATCH" | "GO" }
  | { kind: "countdown"; text: string }
  | { kind: "empty" };

export type SimonPracticePhase = "watch" | "go" | "input" | "gameOver";

export interface SimonPracticeClock {
  phase: SimonPracticePhase;
  /** Local countdown. Meaningful only while `phase` is `input`. */
  timerSeconds: number;
  /**
   * Colors matched during GO or input. Omitted by callers that only advance
   * the phase. When set, the GO → input step keeps it.
   */
  progress?: number;
}

/**
 * Seconds to paint during `input`. Never below 0.
 *
 * `timer` is the synced room clock or the practice countdown. Pass `nowMs`
 * and `deadlineMs` for a local countdown: a deadline already in the past
 * is 0. Positive values are unchanged, so the window is not shortened.
 */
export function simonCountdownSeconds(
  timer: unknown,
  nowMs?: number,
  deadlineMs?: number,
): number {
  const raw = readCountdownSeconds(timer, nowMs, deadlineMs);
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.max(0, raw);
}

function readCountdownSeconds(
  timer: unknown,
  nowMs?: number,
  deadlineMs?: number,
): unknown {
  if (
    typeof deadlineMs === "number" &&
    Number.isFinite(deadlineMs) &&
    typeof nowMs === "number" &&
    Number.isFinite(nowMs)
  ) {
    return (deadlineMs - nowMs) / 1000;
  }
  return timer;
}

function countdownText(timer: unknown): string {
  return String(simonCountdownSeconds(timer));
}

/**
 * What the center circle shows for a synced phase.
 * `timer` is used only when `phase` is `input`.
 */
export function simonCenterCue(phase: unknown, timer: unknown): SimonCenterCue {
  if (phase === "watch") return { kind: "label", text: "WATCH" };
  if (phase === "go") return { kind: "label", text: "GO" };
  if (phase === "input") return { kind: "countdown", text: countdownText(timer) };
  return { kind: "empty" };
}

/** Taps count during `go` and `input`. `watch` and a missing phase send nothing. */
export function simonAcceptsTap(phase: unknown): boolean {
  return phase === "go" || phase === "input";
}

/** Font size for a center label, chosen so the word fits the circle. */
export function simonLabelFontSize(text: "WATCH" | "GO"): number {
  const fitted = Math.floor(SIMON_CENTER_TEXT_WIDTH / (text.length * CAP_WIDTH_RATIO));
  const preferred = text === "GO" ? 28 : fitted;
  return Math.max(SIMON_CENTER_LABEL_MIN_FONT, Math.min(preferred, fitted));
}

/** True when `text` at `fontSize` fits the center circle on one line. */
export function simonLabelFits(text: string, fontSize: number): boolean {
  if (!text || fontSize <= 0) return false;
  return text.length * fontSize * CAP_WIDTH_RATIO <= SIMON_CENTER_TEXT_WIDTH;
}

/**
 * Practice playback has finished. Enter GO and leave the input timer alone
 * so the beat does not consume it.
 */
export function advancePracticeAfterPlayback(
  clock: SimonPracticeClock,
): SimonPracticeClock {
  if (clock.phase !== "watch") return clock;
  return { phase: "go", timerSeconds: clock.timerSeconds };
}

/**
 * The GO beat has finished. Start input at the full practice length.
 * A timer that was already counting, or held over from watch, is replaced.
 * The beat is not subtracted from that window. Progress matched while GO
 * was showing is kept, so those taps still count.
 */
export function advancePracticeAfterGo(clock: SimonPracticeClock): SimonPracticeClock {
  if (clock.phase !== "go") return clock;
  const next: SimonPracticeClock = {
    phase: "input",
    timerSeconds: SIMON_PRACTICE_INPUT_SECONDS,
  };
  if (typeof clock.progress === "number") next.progress = clock.progress;
  return next;
}
