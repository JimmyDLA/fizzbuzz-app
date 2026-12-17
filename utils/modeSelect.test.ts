import { BACK_BUTTON_DEBRIS_TOP, memphisShapesForChrome } from "./memphisShapes";
import {
  HOST_GAME_TITLE,
  JOIN_GAME_TITLE,
  MODE_BUTTON_METRICS,
  MODE_MULTIPLAYER_SUBTITLE,
  MODE_SINGLE_SUBTITLE,
  MULTIPLAYER_PILL,
  backAction,
  leaveGameRoute,
  screenBackAction,
  leaveLobbyAction,
  modeSelectModel,
  modeSelectPill,
  multiplayerModel,
  singlePlayerDestination,
  stackAnimation,
} from "./modeSelect";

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

const party = modeSelectModel({ gameMode: "party", theme: "light", hasSession: false });
assertEqual(party.route, "/", "mode select route");
assertEqual(party.showsBack, false, "mode select has no back button");
assertEqual(party.showsSettings, true, "mode select settings");
assertEqual(party.settingsIsHomeScreen, true, "party/drinking switch stays on home");
assertEqual(party.pill, "MINI PARTY GAMES", "party pill");
assertEqual(party.cardFillClass, "bg-cyan-300", "party card");
assertEqual(party.chrome.backgroundClass, "bg-amber-50", "cream background");
assertEqual(party.chrome.borderColor, "#000000", "light border");
assertEqual(party.divider, "— OR —", "divider");
assertEqual(party.buttons[0].title, "MULTIPLAYER", "multiplayer is first");
assertEqual(party.buttons[0].subtitle, MODE_MULTIPLAYER_SUBTITLE, "multiplayer subtitle");
assertEqual(party.buttons[0].fillClass, "bg-emerald-400", "multiplayer fill");
assertEqual(party.buttons[0].labelColor, "black", "multiplayer label");
assertEqual(party.buttons[0].route, "/multiplayer", "multiplayer route");
assertEqual(
  party.buttons[0].accessibilityLabel,
  "Multiplayer, play with friends, 2 to 12 players",
  "multiplayer a11y",
);
assertEqual(party.buttons[1].title, "SINGLE PLAYER", "single is second");
assertEqual(party.buttons[1].subtitle, MODE_SINGLE_SUBTITLE, "single subtitle");
assertEqual(party.buttons[1].fillClass, "bg-yellow-400", "single fill");
assertEqual(party.buttons[1].labelColor, "black", "single label");
assertEqual(party.buttons[1].route, "/single", "signed-out single route");
assertEqual(MODE_BUTTON_METRICS.faceHeight, 92, "mode face height");
assertEqual(MODE_BUTTON_METRICS.slotHeight, 96, "mode slot height");
assertEqual(MODE_BUTTON_METRICS.labelColor, "black", "mode label color");

const drinkingDark = modeSelectModel({ gameMode: "drinking", theme: "dark", hasSession: true });
assertEqual(drinkingDark.pill, "MINI DRINKING GAMES", "drinking pill");
assertEqual(modeSelectPill("drinking"), "MINI DRINKING GAMES", "pill helper");
assertEqual(modeSelectPill(null), "MINI PARTY GAMES", "unset mode is party copy");
assertEqual(drinkingDark.cardFillClass, "bg-pink-300", "drinking card");
assertEqual(drinkingDark.chrome.backgroundClass, "bg-zinc-950", "dark background");
assertEqual(drinkingDark.chrome.borderColor, "#ffffff", "dark border");
assertEqual(drinkingDark.chrome.shadowClass, "bg-white", "dark shadow");
assertEqual(drinkingDark.buttons[1].route, "/single/home", "signed-in single skips sign-in");
assertEqual(singlePlayerDestination(true), "/single/home", "session destination");
assertEqual(singlePlayerDestination(false), "/single", "no session destination");

const multi = multiplayerModel({ gameMode: "drinking", theme: "dark" });
assertEqual(multi.route, "/multiplayer", "multiplayer route");
assertEqual(multi.showsBack, true, "multiplayer back");
assertEqual(multi.backAccessibilityLabel, "Back to mode select", "back label");
assertEqual(multi.backFallback, "/", "back fallback");
assertEqual(multi.pill, MULTIPLAYER_PILL, "multiplayer pill ignores drinking copy");
assertEqual(multi.cardFillClass, "bg-pink-300", "multiplayer drinking card");
assertEqual(multi.chrome.borderColor, "#ffffff", "multiplayer dark border");
assertEqual(multi.hostTitle, HOST_GAME_TITLE, "host title");
assertEqual(multi.joinTitle, JOIN_GAME_TITLE, "join title");
assertEqual(multi.divider, "— OR —", "multiplayer divider");
assertEqual(multi.inCardBackReturnsTo, "host-join", "pink back stays in the card");
assertEqual(multi.topBackReturnsTo, "/", "top back leaves for mode select");
assertEqual(multi.settingsIsHomeScreen, true, "settings still switch modes");

const lightMulti = multiplayerModel({ gameMode: "party", theme: "light" });
assertEqual(lightMulti.cardFillClass, "bg-cyan-300", "multiplayer party card");
assertEqual(lightMulti.chrome.shadowClass, "bg-black", "light shadow");

assertDeepEqual(stackAnimation(false), { animation: "slide_from_right", animationDuration: 220 }, "slide");
assertDeepEqual(stackAnimation(null), { animation: "slide_from_right", animationDuration: 220 }, "unknown motion slides");
assertDeepEqual(stackAnimation(true), { animation: "fade", animationDuration: 150 }, "reduce motion fades");

assertDeepEqual(backAction(true, "/"), { type: "back" }, "hardware back pops");
assertDeepEqual(backAction(false, "/"), { type: "replace", href: "/" }, "no history replaces home");
assertDeepEqual(
  screenBackAction("replace", true, "/"),
  { type: "replace", href: "/" },
  "single player home back skips sign-in",
);

assertEqual(leaveGameRoute(), "/", "leaving a game lands on mode select");
assertEqual(leaveLobbyAction(), "back", "leaving the lobby pops to multiplayer");

const homeShapes = memphisShapesForChrome(false);
const backShapes = memphisShapesForChrome(true);
assertEqual(homeShapes[0].top, "10%", "home keeps the yellow circle");
assertEqual(backShapes[0].top, BACK_BUTTON_DEBRIS_TOP, "back screens lower the yellow circle");
assertEqual(backShapes[0].top, "13%", "circle clears the back button");
assertEqual(homeShapes[1].top, backShapes[1].top, "other shapes stay put");

console.log("modeSelect.test.ts passed");
