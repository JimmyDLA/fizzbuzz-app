import {
  SIMON_CENTER_COUNTDOWN_FONT,
  SIMON_CENTER_LABEL_MIN_FONT,
  SIMON_CENTER_TEXT_WIDTH,
  SIMON_GO_PHASE_MS,
  SIMON_PRACTICE_INPUT_SECONDS,
  advancePracticeAfterGo,
  advancePracticeAfterPlayback,
  simonAcceptsTap,
  simonCenterCue,
  simonCountdownSeconds,
  simonLabelFits,
  simonLabelFontSize,
  type SimonPracticeClock,
} from "./simonSays";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${label}: expected ${right}, got ${left}`);
  }
}

/** Center cue, tap gate, and practice WATCH → GO → countdown. Run via `npm test`. */
export function runSimonSaysTests(): void {
  assertEqual(SIMON_GO_PHASE_MS, 800, "GO beat matches the server");
  assertEqual(SIMON_PRACTICE_INPUT_SECONDS, 10, "practice input window");
  assertEqual(SIMON_CENTER_TEXT_WIDTH > 0, true, "circle has room for a cue");

  // Synced phase. The held timer (1) during watch and go is not a countdown.
  assertDeepEqual(simonCenterCue("watch", 1), { kind: "label", text: "WATCH" }, "watch");
  assertDeepEqual(simonCenterCue("watch", 7), { kind: "label", text: "WATCH" }, "watch ignores timer");
  assertDeepEqual(simonCenterCue("go", 1), { kind: "label", text: "GO" }, "go");
  assertDeepEqual(simonCenterCue("go", 10), { kind: "label", text: "GO" }, "go ignores timer");
  assertDeepEqual(simonCenterCue("input", 8), { kind: "countdown", text: "8" }, "input");
  assertDeepEqual(simonCenterCue("input", 0), { kind: "countdown", text: "0" }, "input at zero");
  assertDeepEqual(
    simonCenterCue("input", Number.NaN),
    { kind: "countdown", text: "0" },
    "input without a number",
  );

  // The room clock keeps going after the window, and a local deadline can
  // too. Both stay on screen as 0 until the phase actually changes.
  assertEqual(simonCountdownSeconds(8), 8, "positive timer is not shortened");
  assertEqual(simonCountdownSeconds(0), 0, "zero holds");
  assertEqual(simonCountdownSeconds(-1), 0, "negative timer");
  assertEqual(simonCountdownSeconds(-2), 0, "timer -2");
  const passedDeadline = 1_000;
  const afterDeadline = 4_500;
  assertEqual(
    simonCountdownSeconds(8, afterDeadline, passedDeadline),
    0,
    "passed deadline",
  );
  assertEqual(
    simonCountdownSeconds(undefined, 1_000, 3_500),
    2.5,
    "deadline still ahead",
  );
  assertDeepEqual(
    simonCenterCue("input", -1),
    { kind: "countdown", text: "0" },
    "input holds at 0 when the timer is -1",
  );
  assertDeepEqual(
    simonCenterCue("input", -2),
    { kind: "countdown", text: "0" },
    "input holds at 0 when the timer is -2",
  );
  assertDeepEqual(
    simonCenterCue("input", simonCountdownSeconds(8, afterDeadline, passedDeadline)),
    { kind: "countdown", text: "0" },
    "passed deadline paints 0",
  );
  assertDeepEqual(
    simonCenterCue("watch", -2),
    { kind: "label", text: "WATCH" },
    "watch does not paint a negative timer",
  );
  assertDeepEqual(
    simonCenterCue("go", -1),
    { kind: "label", text: "GO" },
    "go does not paint a negative timer",
  );

  // Rejoin paints the same cue from the phase the server copied onto the seat.
  const rejoin: Array<{ phase: string; timer: number; text: string }> = [
    { phase: "watch", timer: 1, text: "WATCH" },
    { phase: "go", timer: 1, text: "GO" },
    { phase: "input", timer: 6, text: "6" },
  ];
  for (const snap of rejoin) {
    const cue = simonCenterCue(snap.phase, snap.timer);
    const text = cue.kind === "empty" ? "" : cue.text;
    assertEqual(text, snap.text, `rejoin ${snap.phase}`);
  }

  // Older server: no phase, or a phase this client does not know. Today's
  // circle stayed empty unless phase was exactly "input", and taps did nothing.
  for (const phase of [undefined, null, "", "gameOver", "playing"]) {
    assertDeepEqual(simonCenterCue(phase, 9), { kind: "empty" }, `fallback ${String(phase)}`);
    assertEqual(simonAcceptsTap(phase), false, `no tap for ${String(phase)}`);
  }

  // Older server that sends watch and input, but not go. WATCH, then the
  // countdown, and taps work as soon as input starts. GO is not invented here.
  assertDeepEqual(simonCenterCue("watch", 3), { kind: "label", text: "WATCH" }, "legacy watch");
  assertEqual(simonAcceptsTap("watch"), false, "legacy watch ignores taps");
  assertDeepEqual(simonCenterCue("input", 7), { kind: "countdown", text: "7" }, "legacy input");
  assertEqual(simonAcceptsTap("input"), true, "legacy input accepts taps");

  // Taps open when GO is showing and stay open through the countdown.
  // Watch still sends nothing. The GO label itself does not change.
  assertEqual(simonAcceptsTap("watch"), false, "watch blocks taps");
  assertEqual(simonAcceptsTap("go"), true, "go accepts taps");
  assertEqual(simonAcceptsTap("input"), true, "input accepts taps");
  assertDeepEqual(simonCenterCue("go", 10), { kind: "label", text: "GO" }, "go label stays GO");
  assertDeepEqual(simonCenterCue("input", 10), { kind: "countdown", text: "10" }, "input stays a countdown");

  const watchSize = simonLabelFontSize("WATCH");
  const goSize = simonLabelFontSize("GO");
  assertEqual(watchSize >= SIMON_CENTER_LABEL_MIN_FONT, true, "WATCH stays readable");
  // The circle is a fixed 86pt on every phone, including iPhone SE.
  assertEqual(simonLabelFits("WATCH", watchSize), true, "WATCH fits the circle");
  assertEqual(goSize >= watchSize, true, "GO is at least as large as WATCH");
  assertEqual(simonLabelFits("GO", goSize), true, "GO fits the circle");
  assertEqual(simonLabelFits("10", SIMON_CENTER_COUNTDOWN_FONT), true, "countdown fits");
  assertEqual(simonLabelFits("WATCH", SIMON_CENTER_LABEL_MIN_FONT), true, "floor still fits");

  // Practice: playback, then an 800ms GO, then the full 10s input window.
  // The GO beat is added in front of that window. A tap during GO stays on
  // the sequence when the countdown starts.
  const dealt: SimonPracticeClock = { phase: "watch", timerSeconds: 10 };
  assertDeepEqual(simonCenterCue(dealt.phase, dealt.timerSeconds), {
    kind: "label",
    text: "WATCH",
  }, "practice watch");
  assertEqual(simonAcceptsTap(dealt.phase), false, "practice watch blocks taps");

  const go = advancePracticeAfterPlayback(dealt);
  assertDeepEqual(go, { phase: "go", timerSeconds: 10 }, "playback enters go without starting the timer");
  assertDeepEqual(simonCenterCue(go.phase, go.timerSeconds), { kind: "label", text: "GO" }, "practice go");
  assertEqual(simonAcceptsTap(go.phase), true, "practice go accepts taps");

  const input = advancePracticeAfterGo(go);
  assertDeepEqual(input, { phase: "input", timerSeconds: 10 }, "go then full input window");
  assertEqual(input.timerSeconds, SIMON_PRACTICE_INPUT_SECONDS, "input length is not shortened");
  assertDeepEqual(simonCenterCue(input.phase, input.timerSeconds), {
    kind: "countdown",
    text: "10",
  }, "practice countdown");
  assertEqual(simonAcceptsTap(input.phase), true, "practice input accepts taps");

  const tappedDuringGo = advancePracticeAfterGo({ ...go, progress: 1 });
  assertDeepEqual(tappedDuringGo, {
    phase: "input",
    timerSeconds: SIMON_PRACTICE_INPUT_SECONDS,
    progress: 1,
  }, "tap during GO carries into input");
  assertEqual(
    tappedDuringGo.timerSeconds,
    SIMON_PRACTICE_INPUT_SECONDS,
    "GO beat is not subtracted from the input window",
  );

  // A timer that already ran down is replaced when the next input window opens.
  const recovered = advancePracticeAfterGo(
    advancePracticeAfterPlayback({ phase: "watch", timerSeconds: 2 }),
  );
  assertEqual(recovered.phase, "input", "next round reaches input");
  assertEqual(recovered.timerSeconds, SIMON_PRACTICE_INPUT_SECONDS, "next input is a full window");

  // Advances from the wrong phase are no-ops, so a beat cannot be skipped.
  const duringInput: SimonPracticeClock = { phase: "input", timerSeconds: 6 };
  assertDeepEqual(advancePracticeAfterPlayback(duringInput), duringInput, "playback advance waits for watch");
  const duringWatch: SimonPracticeClock = { phase: "watch", timerSeconds: 10 };
  assertDeepEqual(advancePracticeAfterGo(duringWatch), duringWatch, "go advance waits for go");
  const over: SimonPracticeClock = { phase: "gameOver", timerSeconds: 0 };
  assertDeepEqual(advancePracticeAfterPlayback(over), over, "game over stays put after playback");
  assertDeepEqual(advancePracticeAfterGo(over), over, "game over stays put after go");

  const sequence: string[] = ["watch"];
  let clock: SimonPracticeClock = { phase: "watch", timerSeconds: 10, progress: 0 };
  assertEqual(simonAcceptsTap(clock.phase), false, "sequence blocks taps during watch");
  clock = advancePracticeAfterPlayback(clock);
  sequence.push(clock.phase);
  assertEqual(simonAcceptsTap(clock.phase), true, "sequence allows taps during go");
  assertDeepEqual(simonCenterCue(clock.phase, clock.timerSeconds), { kind: "label", text: "GO" }, "sequence still shows GO");
  clock = { ...clock, progress: 2 };
  clock = advancePracticeAfterGo(clock);
  sequence.push(clock.phase);
  assertDeepEqual(sequence, ["watch", "go", "input"], "practice sequence");
  assertEqual(clock.progress, 2, "sequence keeps GO progress");
  assertEqual(clock.timerSeconds, SIMON_PRACTICE_INPUT_SECONDS, "sequence keeps the full window");
  assertEqual(simonAcceptsTap(clock.phase), true, "sequence allows taps during input");
  assertDeepEqual(
    simonCenterCue(clock.phase, clock.timerSeconds),
    { kind: "countdown", text: "10" },
    "sequence countdown still starts at 10",
  );
}

runSimonSaysTests();
