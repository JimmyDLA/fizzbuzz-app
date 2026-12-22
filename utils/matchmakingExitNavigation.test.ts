import { SINGLE_HOME_ROUTE, SINGLE_MATCHMAKING_ROUTE } from "./matchmaking";
import { MODE_SELECT_ROUTE, screenBackAction } from "./modeSelect";
import {
  MATCHMAKING_HOME_ROUTE,
  MATCHMAKING_ROUTE,
  claimMatchmakingExit,
  claimMatchmakingHomeExit,
  createMatchmakingExitGate,
  dismissMatchmakingToHome,
  isMatchmakingPath,
  leaveMatchmakingToHome,
  resetMatchmakingExit,
  shouldSkipMatchmakingHomeExit,
} from "./matchmakingExitNavigation";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function fakeRouter() {
  const calls: { type: "dismissTo" | "replace" | "back"; href?: string }[] = [];
  return {
    calls,
    dismissTo(href: never) {
      calls.push({ type: "dismissTo", href: String(href) });
    },
    replace(href: string) {
      calls.push({ type: "replace", href });
    },
    back() {
      calls.push({ type: "back" });
    },
  };
}

assertEqual(MATCHMAKING_HOME_ROUTE, "/single/home", "matchmaking exit home is Play Online");
assertEqual(MATCHMAKING_ROUTE, "/single/matchmaking", "matchmaking route");
assertEqual(isMatchmakingPath("/single/matchmaking"), true, "matchmaking path");
assertEqual(isMatchmakingPath("/single/matchmaking/"), true, "trailing slash is matchmaking");
assertEqual(isMatchmakingPath("/single/home"), false, "home is not matchmaking");
assertEqual(shouldSkipMatchmakingHomeExit("/single/home"), true, "already on Play Online skips another home");
assertEqual(shouldSkipMatchmakingHomeExit("/single/home?rename=1"), true, "rename query is still Play Online");
assertEqual(shouldSkipMatchmakingHomeExit(SINGLE_MATCHMAKING_ROUTE), false, "matchmaking still needs an exit");

const headerBack = createMatchmakingExitGate();
const headerRouter = fakeRouter();
assertEqual(leaveMatchmakingToHome(headerRouter, headerBack), true, "header back leaves once");
assertEqual(headerRouter.calls.length, 1, "header back navigates once");
assertEqual(headerRouter.calls[0]?.type, "dismissTo", "header back dismisses to existing Play Online");
assertEqual(headerRouter.calls[0]?.href, SINGLE_HOME_ROUTE, "header back lands on /single/home");
assertEqual(
  leaveMatchmakingToHome(headerRouter, headerBack),
  false,
  "Colyseus onLeave cannot slide Play Online in a second time",
);
assertEqual(headerRouter.calls.length, 1, "duplicate onLeave does not navigate again");

const hardware = createMatchmakingExitGate();
const hardwareRouter = fakeRouter();
assertEqual(claimMatchmakingHomeExit(hardware), true, "hardware back claims the exit");
dismissMatchmakingToHome(hardwareRouter);
assertEqual(claimMatchmakingHomeExit(hardware), false, "onLeave after hardware back is dropped");
assertEqual(hardwareRouter.calls.length, 1, "hardware back plus onLeave is one transition");

const dropped = createMatchmakingExitGate();
const droppedRouter = fakeRouter();
assertEqual(leaveMatchmakingToHome(droppedRouter, dropped), true, "unexpected disconnect leaves once");
assertEqual(
  leaveMatchmakingToHome(droppedRouter, dropped),
  false,
  "a room-loss effect cannot replace home after onLeave",
);
assertEqual(droppedRouter.calls[0]?.type, "dismissTo", "disconnect pops to the Play Online already on the stack");

const idleKick = createMatchmakingExitGate();
assertEqual(claimMatchmakingExit(idleKick), true, "ready-timeout kick claims the exit");
assertEqual(
  leaveMatchmakingToHome(fakeRouter(), idleKick),
  false,
  "idle kick cannot also slide Play Online in from Matchmaking",
);

const practice = createMatchmakingExitGate();
assertEqual(claimMatchmakingExit(practice), true, "practice claims the exit");
const practiceRouter = fakeRouter();
assertEqual(
  leaveMatchmakingToHome(practiceRouter, practice),
  false,
  "onLeave cannot yank a practice exit back to Play Online",
);
assertEqual(practiceRouter.calls.length, 0, "practice exit does not also dismiss home");

const rename = createMatchmakingExitGate();
assertEqual(claimMatchmakingExit(rename), true, "rename claims the exit");
assertEqual(claimMatchmakingHomeExit(rename), false, "rename is not overwritten by a home exit");

const reenter = createMatchmakingExitGate();
const firstVisit = fakeRouter();
assertEqual(leaveMatchmakingToHome(firstVisit, reenter), true, "first visit leaves");
resetMatchmakingExit(reenter);
const secondVisit = fakeRouter();
assertEqual(leaveMatchmakingToHome(secondVisit, reenter), true, "re-entering Matchmaking can leave again");
assertEqual(secondVisit.calls.length, 1, "second leave still navigates once");
assertEqual(
  leaveMatchmakingToHome(secondVisit, reenter),
  false,
  "second visit still drops the duplicate onLeave",
);

const stacked = createMatchmakingExitGate();
const stackedRouter = fakeRouter();
const first = leaveMatchmakingToHome(stackedRouter, stacked);
const second = leaveMatchmakingToHome(stackedRouter, stacked);
assertEqual(first, true, "first stacked caller navigates");
assertEqual(second, false, "second stacked caller is dropped");
assertEqual(stackedRouter.calls.length, 1, "stacked callers produce one dismissTo");
assert(
  stackedRouter.calls.every((call) => call.type !== "replace"),
  "leaving Matchmaking does not replace a second /single/home onto the stack",
);

const playOnlineBack = screenBackAction("replace", true, MODE_SELECT_ROUTE);
assertEqual(playOnlineBack.type, "replace", "Play Online back replaces");
if (playOnlineBack.type === "replace") {
  assertEqual(playOnlineBack.href, MODE_SELECT_ROUTE, "Play Online back goes to Mode Select");
  assert(playOnlineBack.href !== SINGLE_HOME_ROUTE, "Play Online back is not another Play Online");
  assert(playOnlineBack.href !== SINGLE_MATCHMAKING_ROUTE, "Play Online back is not Matchmaking");
}

console.log("matchmakingExitNavigation.test.ts passed");
