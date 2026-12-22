/**
 * Matchmaking Online Lobby leaves through the header back control.
 * The bottom action area keeps READY UP / CANCEL READY and does not
 * render a LEAVE LOBBY button. Party Mode's lobby is unchanged.
 * Leaving must dismiss to the existing Play Online screen once, even when
 * Colyseus `onLeave` also runs after `disconnect()`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

const matchmakingSource = readRepo("app/single/matchmaking.tsx");
const topBarSource = readRepo("components/online-hub/MatchmakingTopBar.tsx");
const partyLobbySource = readRepo("app/lobby.tsx");
const homeSource = readRepo("app/single/home.tsx");
const layoutSource = readRepo("app/single/_layout.tsx");
const colyseusSource = readRepo("store/colyseusService.ts");
const exitNavSource = readRepo("utils/matchmakingExitNavigation.ts");

assert(!matchmakingSource.includes("LEAVE LOBBY"), "online lobby does not render LEAVE LOBBY");
assert(
  !/title=\{longWait \? "LEAVE" : "LEAVE LOBBY"\}/.test(matchmakingSource),
  "online lobby does not swap the bottom leave title on a long wait",
);
assert(matchmakingSource.includes('title={isReady ? "CANCEL READY" : "READY UP!"}'), "READY UP / CANCEL READY stays");
assert(matchmakingSource.includes("READY UP IN {formatReadyDeadline(localDeadlineMs)}"), "ready deadline banner stays");
assert(matchmakingSource.includes("<MatchmakingTopBar onBack={leaveLobby} />"), "header back still leaves the lobby");
assert(matchmakingSource.includes("resetMatchmakingExit()"), "opening Matchmaking resets the one-shot exit gate");
assert(matchmakingSource.includes("claimMatchmakingExit()"), "leaveLobby claims the exit before disconnect");
assert(matchmakingSource.includes("dismissMatchmakingToHome(router)"), "leaveLobby dismisses to the existing Play Online screen");
assert(
  !/router\.replace\(SINGLE_HOME_ROUTE as never\)/.test(matchmakingSource),
  "leaveLobby does not replace Matchmaking with a second /single/home",
);
assert(matchmakingSource.includes("hardwareBackPress"), "Android hardware back still leaves the lobby");
assert(matchmakingSource.includes("leaveLobby()"), "hardware back uses the same leaveLobby path");
assert(topBarSource.includes('accessibilityLabel="Leave lobby"'), "header back button remains the leave control");
assert(topBarSource.includes('icon="chevron-back"'), "header still shows the top-left back chevron");
assert(partyLobbySource.includes('title="LEAVE ROOM"'), "Party Mode lobby still has LEAVE ROOM");
assertEqual(
  (matchmakingSource.match(/paddingBottom: 8, paddingTop: 8/g) ?? []).length,
  1,
  "bottom action area keeps its padding above the safe area",
);

assert(homeSource.includes('router.push("/single/matchmaking" as never)'), "Play Online pushes Matchmaking so home stays underneath");
assert(homeSource.includes('useScreenBack(MODE_SELECT_ROUTE, "replace")'), "Play Online back still replaces to Mode Select");
assert(layoutSource.includes('<Stack.Screen name="home" />'), "single stack still registers Play Online");
assert(layoutSource.includes('<Stack.Screen name="matchmaking" />'), "single stack still registers Matchmaking");

assert(colyseusSource.includes("claimMatchmakingExit()"), "Colyseus onLeave claims the same Matchmaking exit gate");
assert(colyseusSource.includes("router.dismissTo(exitRoute as never)"), "unexpected online leave dismisses to Play Online");
assert(
  colyseusSource.includes("listenGeneration !== roomListenGeneration"),
  "a late onLeave from a previous seat cannot navigate the next Matchmaking visit",
);
assert(exitNavSource.includes("router.dismissTo(MATCHMAKING_HOME_ROUTE as never)"), "exit helper pops to /single/home");
assert(exitNavSource.includes("if (consumed) return false"), "the exit gate is single-fire");

console.log("utils/matchmaking.leave.test.ts passed");
