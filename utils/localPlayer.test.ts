import { findLocalPlayer } from "./localPlayer";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

export function runLocalPlayerTests(): void {
  const players = [
    { id: "one", name: "Ada" },
    { id: "two", name: "Bea" },
  ];
  assertEqual(findLocalPlayer(players, "two", "Ada")?.name, "Bea", "session id is preferred");
  assertEqual(findLocalPlayer(players, "missing", "Bea")?.id, "two", "unknown session falls back to name");
  assertEqual(findLocalPlayer(players, "", ""), undefined, "empty identity finds nobody");
}

runLocalPlayerTests();
