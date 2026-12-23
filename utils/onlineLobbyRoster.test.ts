import { diffRosterToasts } from "./onlineEdgeCases";
import { dedupeLobbyPlayersByUserId, isLocalOnlineSeat } from "./onlineLobbyRoster";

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

const ghost = {
  id: "sess-ghost",
  name: "Jimmy",
  userId: "user-jimmy",
  isConnected: true,
};
const you = {
  id: "sess-you",
  name: "Jimmy",
  userId: "user-jimmy",
  isConnected: true,
};
const other = {
  id: "sess-alex",
  name: "Alex",
  userId: "user-alex",
  isConnected: true,
};

assertDeepEqual(
  dedupeLobbyPlayersByUserId([ghost, you, other], "sess-you").map((player) => player.id),
  ["sess-you", "sess-alex"],
  "duplicate userId keeps the local YOU session",
);

assertDeepEqual(
  dedupeLobbyPlayersByUserId(
    [
      { ...ghost, isConnected: false },
      { ...ghost, id: "sess-newer", isConnected: true },
    ],
    "sess-missing",
  ).map((player) => player.id),
  ["sess-newer"],
  "without a local session the connected seat wins",
);

assertDeepEqual(
  dedupeLobbyPlayersByUserId(
    [
      { id: "old", name: "Jimmy", userId: "user-jimmy", isConnected: true },
      { id: "new", name: "Jimmy", userId: "user-jimmy", isConnected: true },
    ],
    "",
  ).map((player) => player.id),
  ["new"],
  "two connected duplicates keep the newest seat",
);

assertDeepEqual(
  dedupeLobbyPlayersByUserId(
    [
      { id: "party-a", name: "Ada" },
      { id: "party-b", name: "Bea" },
    ],
    "party-a",
  ).map((player) => player.id),
  ["party-a", "party-b"],
  "seats without a userId are not collapsed",
);

assertEqual(
  isLocalOnlineSeat({ id: "sess-you", userId: "user-jimmy" }, "sess-you", "user-jimmy"),
  true,
  "local session is self",
);
assertEqual(
  isLocalOnlineSeat({ id: "sess-ghost", userId: "user-jimmy" }, "sess-you", "user-jimmy"),
  true,
  "same userId is self even with a different session",
);
assertEqual(
  isLocalOnlineSeat({ id: "sess-alex", userId: "user-alex" }, "sess-you", "user-jimmy"),
  false,
  "another account is not self",
);

assertDeepEqual(
  diffRosterToasts(
    [{ id: "sess-you", name: "Jimmy", userId: "user-jimmy" }],
    [
      { id: "sess-you", name: "Jimmy", userId: "user-jimmy" },
      { id: "sess-ghost", name: "Jimmy", userId: "user-jimmy" },
    ],
    "sess-you",
    "user-jimmy",
  ),
  [],
  "JOINED toast never fires for the local userId",
);

assertDeepEqual(
  diffRosterToasts(
    [{ id: "sess-you", name: "Jimmy", userId: "user-jimmy" }],
    [
      { id: "sess-you", name: "Jimmy", userId: "user-jimmy" },
      { id: "sess-alex", name: "Alex", userId: "user-alex" },
    ],
    "sess-you",
    "user-jimmy",
  ),
  ["Alex joined"],
  "another player still toasts",
);

assertDeepEqual(
  diffRosterToasts(
    [{ id: "sess-you", name: "Jimmy", userId: "user-jimmy" }],
    [
      { id: "sess-you", name: "Jimmy", userId: "user-jimmy" },
      { id: "sess-ghost", name: "Jimmy", userId: "user-jimmy" },
    ],
    "sess-you",
  ),
  ["Jimmy joined"],
  "session-only matching still toasts a second seat of the same name",
);

console.log("utils/onlineLobbyRoster.test.ts passed");
