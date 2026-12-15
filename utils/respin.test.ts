import {
  RESPIN_USE_DISABLED_OPACITY,
  canPlayRespin,
  readWheelLanded,
  respinUseButton,
  type RespinPlayState,
} from "./respin";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

/** Respin stays disabled until this round's wheel has landed. Run via `npm test`. */
export function runRespinTests(): void {
  assertEqual(
    canPlayRespin({ wheelLanded: false }),
    false,
    "not landed means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: false, phase: "wheel" }),
    false,
    "not landed on wheel means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: false, phase: "chart" }),
    false,
    "not landed on chart means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: false, phase: "countdown" }),
    false,
    "not landed during countdown means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: false, phase: "playing" }),
    false,
    "not landed during playing means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: false, phase: "resolution" }),
    false,
    "not landed during resolution means disabled",
  );

  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "wheel" }),
    true,
    "landed on wheel means enabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "chart" }),
    true,
    "landed on chart means enabled",
  );

  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "countdown" }),
    false,
    "landed during countdown means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "playing" }),
    false,
    "landed during playing means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "resolution" }),
    false,
    "landed during resolution means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "lobby" }),
    false,
    "landed in the lobby means disabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: true, phase: "gameover" }),
    false,
    "landed at game over means disabled",
  );

  // An older server omits the field. That stays enabled, including when the
  // redux value is null because the boolean never arrived.
  assertEqual(
    canPlayRespin({ wheelLanded: undefined }),
    true,
    "undefined means enabled",
  );
  assertEqual(canPlayRespin({}), true, "missing wheelLanded means enabled");
  assertEqual(
    canPlayRespin({ wheelLanded: undefined, phase: "wheel" }),
    true,
    "undefined on wheel means enabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: undefined, phase: "chart" }),
    true,
    "undefined on chart means enabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: null, phase: "wheel" }),
    true,
    "null on wheel means enabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: null, phase: "chart" }),
    true,
    "null on chart means enabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: undefined, phase: "countdown" }),
    false,
    "undefined during countdown keeps today's phase window",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: null, phase: "playing" }),
    false,
    "null during playing keeps today's phase window",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: null, phase: "resolution" }),
    false,
    "null during resolution keeps today's phase window",
  );

  assertEqual(readWheelLanded(true), true, "server true");
  assertEqual(readWheelLanded(false), false, "server false");
  assertEqual(readWheelLanded(undefined), null, "missing field");
  assertEqual(readWheelLanded(null), null, "null field");
  assertEqual(readWheelLanded(1), null, "non-boolean field");
  assertEqual(
    canPlayRespin({ wheelLanded: readWheelLanded(undefined), phase: "chart" }),
    true,
    "older server on the chart stays enabled",
  );
  assertEqual(
    canPlayRespin({ wheelLanded: readWheelLanded(false), phase: "wheel" }),
    false,
    "synced false on the wheel stays disabled",
  );

  // The detail view calls respinUseButton with the current lobby state on
  // each render, so a wheelLanded change while it is open moves Use live.
  assertUse(
    { wheelLanded: false, phase: "wheel" },
    false,
    "open before the wheel lands",
  );
  assertUse(
    { wheelLanded: false, phase: "chart" },
    false,
    "open on the chart before the wheel lands",
  );
  assertUse(
    { wheelLanded: true, phase: "wheel" },
    true,
    "same view after the wheel lands",
  );
  assertUse(
    { wheelLanded: true, phase: "chart" },
    true,
    "landed on the chart enables Use",
  );
  assertUse(
    { wheelLanded: false, phase: "wheel" },
    false,
    "replacement spin disables Use again",
  );
  assertUse(
    { wheelLanded: null, phase: "wheel" },
    true,
    "older server on the wheel leaves Use enabled",
  );
  assertUse(
    { wheelLanded: undefined, phase: "chart" },
    true,
    "missing wheelLanded on the chart leaves Use enabled",
  );
  assertUse(
    { wheelLanded: null, phase: "countdown" },
    false,
    "older server still disables Use during countdown",
  );
  assertUse(
    { wheelLanded: true, phase: "countdown" },
    false,
    "landed during countdown keeps Use disabled",
  );
  assertUse(
    { wheelLanded: true, phase: "playing" },
    false,
    "landed during playing keeps Use disabled",
  );
  assertUse(
    { wheelLanded: true, phase: "resolution" },
    false,
    "landed during resolution keeps Use disabled",
  );
  assertUse(
    { wheelLanded: false, phase: "resolution" },
    false,
    "not landed during resolution keeps Use disabled",
  );

  assertEqual(
    RESPIN_USE_DISABLED_OPACITY < 1,
    true,
    "disabled Use is faded",
  );
  assertEqual(
    RESPIN_USE_DISABLED_OPACITY,
    0.5,
    "disabled Use uses the dock's disabled-button fade",
  );
}

function assertUse(
  state: RespinPlayState,
  sendsUse: boolean,
  label: string,
): void {
  const button = respinUseButton(state);
  const play = canPlayRespin(state);
  assertEqual(button.sendsUse, sendsUse, `${label}: sends`);
  assertEqual(button.sendsUse, play, `${label}: sends matches canPlayRespin`);
  assertEqual(button.disabled, !sendsUse, `${label}: disabled`);
  assertEqual(
    button.accessibilityDisabled,
    button.disabled,
    `${label}: accessibilityState.disabled`,
  );
  assertEqual(
    button.disabled && button.sendsUse,
    false,
    `${label}: disabled Use does not send`,
  );
  assertEqual(
    button.opacity,
    sendsUse ? 1 : RESPIN_USE_DISABLED_OPACITY,
    `${label}: opacity`,
  );
}

runRespinTests();
