import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { stackAnimation } from "./modeSelect";
import {
  BOTTOM_SHEET_MODAL_ANIMATION,
  DIALOG_MODAL_ANIMATION,
  exitReplace,
  exitTo,
  forwardReplace,
  modalAnimationFor,
  pendingReplaceAnimationType,
  resetPendingReplaceAnimation,
  stackNavigatorOptions,
} from "./screenTransitions";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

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

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

function walk(dir: string, files: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, files);
      continue;
    }
    files.push(full);
  }
}

resetPendingReplaceAnimation();

assertDeepEqual(stackAnimation(false), { animation: "slide_from_right", animationDuration: 220 }, "slide");
assertDeepEqual(stackAnimation(null), { animation: "slide_from_right", animationDuration: 220 }, "unknown motion slides");
assertDeepEqual(stackAnimation(true), { animation: "fade", animationDuration: 150 }, "reduce motion fades");

assertDeepEqual(
  stackNavigatorOptions(stackAnimation(false)),
  {
    headerShown: false,
    gestureEnabled: false,
    animation: "slide_from_right",
    animationDuration: 220,
    animationTypeForReplace: "push",
  },
  "default stack options slide and push replacements",
);
assertDeepEqual(
  stackNavigatorOptions(stackAnimation(true)),
  {
    headerShown: false,
    gestureEnabled: false,
    animation: "fade",
    animationDuration: 150,
    animationTypeForReplace: "push",
  },
  "reduce motion stack options fade for 150ms",
);

const rootLayout = readRepo("app/_layout.tsx");
const singleLayout = readRepo("app/single/_layout.tsx");
assert(rootLayout.includes("stackAnimation(useReduceMotion())"), "root layout reads OS reduce motion");
assert(rootLayout.includes("stackNavigatorOptions(motion)"), "root layout uses shared stack options");
assert(!rootLayout.includes('animation: "fade"'), "root layout no longer defaults every screen to fade");
assert(rootLayout.includes('<Stack.Screen name="lobby" />'), "lobby stays on the root stack");
assert(rootLayout.includes('<Stack.Screen name="chart" />'), "chart stays on the root stack");
assert(rootLayout.includes('<Stack.Screen name="game" />'), "game stays on the root stack");
assert(rootLayout.includes('<Stack.Screen name="podium" />'), "podium stays on the root stack");
assert(singleLayout.includes("stackAnimation(useReduceMotion())"), "single layout reads OS reduce motion");
assert(singleLayout.includes("stackNavigatorOptions(motion)"), "single layout uses shared stack options");
assert(readRepo("hooks/useReduceMotion.ts").includes("AccessibilityInfo.isReduceMotionEnabled()"), "reduce motion reads the OS flag");
assert(readRepo("hooks/useReduceMotion.ts").includes("reduceMotionChanged"), "reduce motion listens for OS changes");

const replaceCalls: string[] = [];
const fakeReplace = {
  replace(href: never) {
    replaceCalls.push(String(href));
  },
};
const dismissCalls: string[] = [];
const fakeExit = {
  dismissTo(href: never) {
    dismissCalls.push(String(href));
  },
};

forwardReplace(fakeReplace, "/single/home");
assertEqual(pendingReplaceAnimationType(), "push", "sign-in to Play Online stays a forward replace");
assertEqual(replaceCalls[0], "/single/home", "forward replace lands on Play Online");

forwardReplace(fakeReplace, "/chart");
assertEqual(pendingReplaceAnimationType(), "push", "lobby to chart stays a forward replace");

exitReplace(fakeReplace, "/");
assertEqual(pendingReplaceAnimationType(), "pop", "Play Online back to Mode Select pops");
assertEqual(replaceCalls[2], "/", "Play Online back still lands on Mode Select");

exitTo(fakeExit, "/single/home");
assertEqual(pendingReplaceAnimationType(), "pop", "podium/chart/matchmaking exit pops to Play Online");
assertEqual(dismissCalls[0], "/single/home", "match exit dismisses to Play Online");

exitTo(fakeExit, "/single/login");
assertEqual(pendingReplaceAnimationType(), "pop", "forgot/reset password pops to login");
assertEqual(dismissCalls[1], "/single/login", "password recovery returns to login");

assertEqual(readRepo("hooks/useScreenBack.ts").includes("exitReplace(router, action.href)"), true, "screen back replace pops");
assertEqual(readRepo("hooks/usePostSignInRedirect.ts").includes("forwardReplace(router, next)"), true, "post sign-in replace stays forward");
assertEqual(readRepo("app/lobby.tsx").includes('forwardReplace(router, "/chart")'), true, "lobby to chart stays forward");
assertEqual(readRepo("app/single/home.tsx").includes('useScreenBack(MODE_SELECT_ROUTE, "replace")'), true, "Play Online back still uses replace fallback");
assertEqual(readRepo("app/chart.tsx").includes("exitTo(router, matchExitRoute(matchKind))"), true, "chart exit pops");
assertEqual(readRepo("app/podium.tsx").includes('exitTo(router, matchExitRoute("online"))'), true, "podium exit pops to Play Online");
assertEqual(readRepo("app/podium.tsx").includes('forwardReplace(router, "/single/matchmaking")'), true, "play again stays forward");
assertEqual(readRepo("app/single/forgot-password.tsx").includes('exitTo(router, "/single/login")'), true, "forgot password pops to login");
assertEqual(readRepo("app/single/reset-password.tsx").includes('exitTo(router, "/single/login")'), true, "reset password pops to login");
assertEqual(readRepo("utils/matchmakingExitNavigation.ts").includes('setPendingReplaceAnimation("pop")'), true, "matchmaking leave marks a pop replace");

const exitScreen = readRepo("components/online-hub/OnlineExitScreen.tsx");
const kicked = readRepo("app/single/kicked.tsx");
const removed = readRepo("app/single/removed.tsx");
const matchEnded = readRepo("app/single/match-ended.tsx");
const colyseus = readRepo("store/colyseusService.ts");

assert(exitScreen.includes("exitTo(router, SINGLE_HOME_ROUTE)"), "kicked/removed/match-ended HOME pops to Play Online");
assert(!exitScreen.includes("dismissAll("), "online exit screen does not dismissAll");
assert(!exitScreen.includes("router.replace(SINGLE_HOME_ROUTE"), "online exit HOME does not replace a second Play Online");
assert(kicked.includes('OnlineExitScreen kind="idle-kick"'), "kicked uses the shared exit screen");
assert(removed.includes('OnlineExitScreen kind="seat-expired"'), "removed uses the shared exit screen");
assert(matchEnded.includes('OnlineExitScreen kind="match-ended"'), "match-ended uses the shared exit screen");
assert(!colyseus.includes("router.dismissAll()"), "colyseus exits no longer dismissAll then replace");
assert(colyseus.includes("forwardReplace(router, href)"), "kicked/removed/match-ended arrive with one replace");
assert(colyseus.includes("exitTo(router, href)"), "leaving a match pops once to the exit route");

assertEqual(modalAnimationFor("sheet"), "slide", "bottom sheets slide");
assertEqual(modalAnimationFor("dialog"), "fade", "dialogs fade");
assertEqual(BOTTOM_SHEET_MODAL_ANIMATION, "slide", "sheet constant");
assertEqual(DIALOG_MODAL_ANIMATION, "fade", "dialog constant");

assert(readRepo("components/online-hub/HubSheet.tsx").includes('animationType="slide"'), "HubSheet slides");
assert(readRepo("components/CardDock.tsx").includes('animationType="slide"'), "CardDock pickers slide");
assertEqual(
  (readRepo("components/CardDock.tsx").match(/animationType="slide"/g) ?? []).length,
  2,
  "Wild Card and Shield pickers both slide",
);
assertEqual(
  (readRepo("components/CardDock.tsx").match(/animationType="fade"/g) ?? []).length,
  2,
  "CardDock overflow and action dialogs fade",
);

const modalFiles: string[] = [];
walk(join(process.cwd(), "app"), modalFiles);
walk(join(process.cwd(), "components"), modalFiles);

const modalSources = modalFiles.filter((file) => /\.(tsx|ts)$/.test(file) && readFileSync(file, "utf8").includes("<Modal"));
assert(modalSources.length > 0, "repo still has Modal usages to audit");

for (const file of modalSources) {
  const source = readFileSync(file, "utf8");
  const relativePath = relative(process.cwd(), file);
  const types = [...source.matchAll(/animationType="([^"]+)"/g)].map((match) => match[1]);
  assert(types.length > 0, `${relativePath} sets animationType on every Modal`);
  assert(!types.includes("none"), `${relativePath} does not skip Modal animation`);
  for (const type of types) {
    assert(type === "slide" || type === "fade", `${relativePath} uses slide or fade, got ${type}`);
  }
}

assert(readRepo("components/online-hub/DisplayNameOnboardingModal.tsx").includes('animationType="fade"'), "onboarding fades");
assert(readRepo("components/SettingsDropdown.tsx").includes('animationType="fade"'), "settings dropdown fades");
assert(readRepo("components/SpecialtyCardModal.tsx").includes('animationType="fade"'), "specialty card dialog fades");
assert(readRepo("components/CardAnnouncementPopup.tsx").includes('animationType="fade"'), "card announcement fades");
assert(readRepo("components/CardAwardPopup.tsx").includes('animationType="fade"'), "card award fades");
assert(readRepo("components/games/MathProblemUI.tsx").includes('animationType="fade"'), "math modal fades");
assert(readRepo("components/games/RockPaperScissorsUI.tsx").includes('animationType="fade"'), "RPS modal fades");
assert(readRepo("components/games/TriviaUI.tsx").includes('animationType="fade"'), "trivia modal fades");

resetPendingReplaceAnimation();
console.log("utils/screenTransitions.test.ts passed");
