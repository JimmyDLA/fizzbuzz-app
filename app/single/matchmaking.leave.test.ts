/**
 * Matchmaking Online Lobby leaves through the header back control.
 * The bottom action area keeps READY UP / CANCEL READY and does not
 * render a LEAVE LOBBY button. Party Mode's lobby is unchanged.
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

assert(!matchmakingSource.includes("LEAVE LOBBY"), "online lobby does not render LEAVE LOBBY");
assert(
  !/title=\{longWait \? "LEAVE" : "LEAVE LOBBY"\}/.test(matchmakingSource),
  "online lobby does not swap the bottom leave title on a long wait",
);
assert(matchmakingSource.includes('title={isReady ? "CANCEL READY" : "READY UP!"}'), "READY UP / CANCEL READY stays");
assert(matchmakingSource.includes("READY UP IN {formatReadyDeadline(localDeadlineMs)}"), "ready deadline banner stays");
assert(matchmakingSource.includes("<MatchmakingTopBar onBack={leaveLobby} />"), "header back still leaves the lobby");
assert(
  /const leaveLobby = \(\) => \{\s*colyseusService\.disconnect\(\);\s*router\.replace\(SINGLE_HOME_ROUTE as never\);/.test(
    matchmakingSource,
  ),
  "leaveLobby disconnects from Colyseus and returns to /single/home",
);
assert(topBarSource.includes('accessibilityLabel="Leave lobby"'), "header back button remains the leave control");
assert(topBarSource.includes('icon="chevron-back"'), "header still shows the top-left back chevron");
assert(partyLobbySource.includes('title="LEAVE ROOM"'), "Party Mode lobby still has LEAVE ROOM");
assertEqual(
  (matchmakingSource.match(/paddingBottom: 8, paddingTop: 8/g) ?? []).length,
  1,
  "bottom action area keeps its padding above the safe area",
);

console.log("matchmaking.leave.test.ts passed");
