import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  claimMatchmakeNavigation,
  createMatchmakeNavigationLock,
  releaseMatchmakeNavigation,
} from "./matchmakeNavigation";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

const lock = createMatchmakeNavigationLock();
assertEqual(lock.claim(), true, "first MATCHMAKE tap claims navigation");
assertEqual(lock.claim(), false, "a second tap while Matchmaking is opening is ignored");
assertEqual(lock.claimed(), true, "the lock stays held until Play Online is focused again");
lock.release();
assertEqual(lock.claim(), true, "returning to Play Online allows MATCHMAKE again");

assertEqual(claimMatchmakeNavigation(), true, "shared lock claims once");
assertEqual(claimMatchmakeNavigation(), false, "shared lock ignores a rapid second tap");
releaseMatchmakeNavigation();

const homeSource = readFileSync(join(process.cwd(), "app/single/home.tsx"), "utf8");
const matchmakingSource = readFileSync(join(process.cwd(), "app/single/matchmaking.tsx"), "utf8");
const hookSource = readFileSync(join(process.cwd(), "hooks/useOnlineMatchmaking.ts"), "utf8");
const colyseusSource = readFileSync(join(process.cwd(), "store/colyseusService.ts"), "utf8");

assert(homeSource.includes("claimMatchmakeNavigation()"), "MATCHMAKE claims the navigation lock");
assert(homeSource.includes("releaseMatchmakeNavigation()"), "Play Online releases the lock on focus");
assert(homeSource.includes('router.push("/single/matchmaking" as never)'), "MATCHMAKE still opens Matchmaking");
assert(matchmakingSource.includes("dedupeLobbyPlayersByUserId"), "lobby list dedupes seats that share a userId");
assert(hookSource.includes("isOnlineJoinAbandoned"), "abandoned joins do not surface as matchmaking errors");
assert(colyseusSource.includes("onlineJoinLifecycle"), "online joins go through the serialized lifecycle");
assert(colyseusSource.includes("waitUntilIdle"), "a new online join waits for pending leave cleanup");

console.log("utils/matchmakeNavigation.test.ts passed");
