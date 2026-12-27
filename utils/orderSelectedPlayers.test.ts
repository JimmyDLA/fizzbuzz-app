import { readFileSync } from "node:fs";
import { join } from "node:path";
import { orderSelectedPlayers } from "./orderSelectedPlayers";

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
  if (left !== right) {
    throw new Error(`${label}: expected ${right}, got ${left}`);
  }
}

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

function idsOf(players: readonly { id: string }[]): string[] {
  return players.map((player) => player.id);
}

/** 2v2 team pairing follows selectedPlayers, not lobby join order. Run via `npm test`. */
export function runOrderSelectedPlayersTests(): void {
  const lobbyJoinOrder = [
    { id: "ada", name: "Ada" },
    { id: "bea", name: "Bea" },
    { id: "cal", name: "Cal" },
    { id: "dee", name: "Dee" },
  ];
  const shuffledTeams = ["cal", "ada", "dee", "bea"];

  const ordered = orderSelectedPlayers(lobbyJoinOrder, shuffledTeams);
  assertDeepEqual(
    idsOf(ordered),
    shuffledTeams,
    "selectedPlayers order is preserved when lobby join order differs",
  );
  assertEqual(ordered[0]?.name, "Cal", "team 1 starts with selectedPlayers[0]");
  assertEqual(ordered[1]?.name, "Ada", "team 1 teammate is selectedPlayers[1]");
  assertEqual(ordered[2]?.name, "Dee", "team 2 starts with selectedPlayers[2]");
  assertEqual(ordered[3]?.name, "Bea", "team 2 teammate is selectedPlayers[3]");

  const filteredJoinOrder = lobbyJoinOrder.filter((player) =>
    shuffledTeams.includes(player.id),
  );
  assertDeepEqual(
    idsOf(filteredJoinOrder),
    ["ada", "bea", "cal", "dee"],
    "filtering players keeps lobby join order and would mis-pair 2v2 teams",
  );
  assert(
    idsOf(filteredJoinOrder).join(",") !== shuffledTeams.join(","),
    "join-order filter is not the server 2v2 pairing",
  );

  assertDeepEqual(
    idsOf(orderSelectedPlayers(lobbyJoinOrder, ["ada", "bea", "cal", "dee"])),
    ["ada", "bea", "cal", "dee"],
    "already-aligned order stays aligned",
  );
  assertDeepEqual(
    idsOf(orderSelectedPlayers(lobbyJoinOrder, ["bea", "dee"])),
    ["bea", "dee"],
    "a shorter selected roster still follows selectedPlayers",
  );

  assertDeepEqual(orderSelectedPlayers(lobbyJoinOrder, []), [], "empty selected ids");
  assertDeepEqual(orderSelectedPlayers(lobbyJoinOrder, null), [], "null selected ids");
  assertDeepEqual(orderSelectedPlayers(lobbyJoinOrder, undefined), [], "missing selected ids");
  assertDeepEqual(orderSelectedPlayers([], shuffledTeams), [], "empty players");
  assertDeepEqual(orderSelectedPlayers(null, shuffledTeams), [], "null players");
  assertDeepEqual(orderSelectedPlayers(undefined, shuffledTeams), [], "missing players");

  assertDeepEqual(
    idsOf(orderSelectedPlayers(lobbyJoinOrder, ["cal", "ghost", "ada", "dee", "bea"])),
    ["cal", "ada", "dee", "bea"],
    "unknown ids are skipped without shifting later teammates",
  );
  assertDeepEqual(
    idsOf(orderSelectedPlayers(lobbyJoinOrder, ["cal", "ada", "cal", "dee", "bea", "ada"])),
    ["cal", "ada", "dee", "bea"],
    "duplicate selected ids keep the first occurrence",
  );
  assertDeepEqual(
    idsOf(
      orderSelectedPlayers(
        [
          { id: "ada", name: "Ada" },
          { id: "ada", name: "Ada clone" },
          { id: "bea", name: "Bea" },
        ],
        ["bea", "ada"],
      ),
    ),
    ["bea", "ada"],
    "duplicate player rows keep the first lobby seat",
  );
  assertDeepEqual(
    idsOf(orderSelectedPlayers(lobbyJoinOrder, ["", "cal", "ada"])),
    ["cal", "ada"],
    "blank selected ids are ignored",
  );

  const chartSource = readRepo("app/chart.tsx");
  assert(
    chartSource.includes("orderSelectedPlayers"),
    "wheel screen maps displayedPlayers through orderSelectedPlayers",
  );
  assert(
    !chartSource.includes("displayedPlayers.includes"),
    "wheel screen does not filter players by displayedPlayers membership",
  );
  assert(
    /gamePhase === ["']wheel["'] && !isSpinning/.test(chartSource) &&
      chartSource.includes("setDisplayedPlayers(selectedPlayersList);"),
    "landed wheel stays synced when selectedPlayers updates late",
  );

  const balloonSource = readRepo("components/games/BalloonInflateUI.tsx");
  assert(
    balloonSource.includes("orderSelectedPlayers"),
    "Balloon Inflate lists other contestants in selectedPlayers order",
  );
  assert(
    !balloonSource.includes("selectedPlayersList.includes"),
    "Balloon Inflate does not filter players by selectedPlayers membership",
  );

  const tappingSource = readRepo("components/games/TappingRaceUI.tsx");
  assert(
    tappingSource.includes("orderSelectedPlayers"),
    "Tapping Race lists other contestants in selectedPlayers order",
  );
  assert(
    !tappingSource.includes("selectedPlayers?.includes"),
    "Tapping Race does not filter players by selectedPlayers membership",
  );
}

runOrderSelectedPlayersTests();
console.log("utils/orderSelectedPlayers.test.ts passed");
