import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  EXCLUDED_2V2_CATEGORIES,
  MATCH_MODES,
  MINI_GAME_CATEGORIES,
  MINI_GAME_SCREEN,
  STAKE_YOUR_CLAIM,
  categoryAllowsMode,
  categorySupports2v2,
  connectedPlayerIds,
  everyonePlaysRoster,
  resolveMatchMode,
  selectableMatchModes,
  wheelCategories,
} from "./miniGameCatalog";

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

const TWO_V_TWO_GAMES = [
  "Tapping Race",
  "Math Problem",
  "Lumber Cut",
  "Trivia",
  "Cyclone",
  "Balloon Inflate",
  "Simon Says",
  "Scrabble",
  "Screen Painting",
  "Perfection",
  STAKE_YOUR_CLAIM,
] as const;

const BR_ONLY_GAMES = [
  "Hot Potato",
] as const;

/** Catalog, Wild Card, and DEV MODE mode rules. Run via `npm test`. */
export function runMiniGameCatalogTests(): void {
  assertEqual(MINI_GAME_CATEGORIES.length, 12, "the wheel pool has 12 mini-games");
  assertEqual(
    MINI_GAME_CATEGORIES.includes("Rock Paper Scissors"),
    false,
    "Rock Paper Scissors is gone from the catalog",
  );
  assertEqual(
    Object.prototype.hasOwnProperty.call(MINI_GAME_SCREEN, "Rock Paper Scissors"),
    false,
    "Rock Paper Scissors has no screen mapping",
  );
  assertDeepEqual([...MATCH_MODES], ["2v2", "BR"], "legal modes are 2v2 and BR");
  assertEqual(MATCH_MODES.includes("1v1" as never), false, "1v1 is not a match mode");

  for (const category of MINI_GAME_CATEGORIES) {
    assert(MINI_GAME_SCREEN[category]?.length > 0, `${category} has a screen`);
    assertEqual(categoryAllowsMode(category, "BR"), true, `${category} allows BR`);
    assertEqual(categoryAllowsMode(category, "1v1"), false, `${category} rejects 1v1`);
  }

  for (const category of TWO_V_TWO_GAMES) {
    assertEqual(categorySupports2v2(category), true, `${category} supports 2v2`);
    assertEqual(
      EXCLUDED_2V2_CATEGORIES.includes(category),
      false,
      `${category} is not excluded from 2v2`,
    );
  }
  for (const category of BR_ONLY_GAMES) {
    assertEqual(categorySupports2v2(category), false, `${category} is BR only`);
    assertEqual(
      EXCLUDED_2V2_CATEGORIES.includes(category),
      true,
      `${category} is excluded from 2v2`,
    );
  }
  assertEqual(
    categorySupports2v2("Screen Painting"),
    true,
    "Screen Painting supports 2v2",
  );
  assertEqual(categorySupports2v2("Simon Says"), true, "Simon Says supports 2v2");
  assertEqual(categorySupports2v2("Perfection"), true, "Perfection supports 2v2");
  assertEqual(TWO_V_TWO_GAMES.length, 11, "eleven games support 2v2");

  assertDeepEqual(
    selectableMatchModes(4, "Tapping Race"),
    ["2v2", "BR"],
    "4 players and a 2v2 game offer 2v2 and BR",
  );
  assertDeepEqual(
    selectableMatchModes(4, "Screen Painting"),
    ["2v2", "BR"],
    "4 players can play Screen Painting as 2v2",
  );
  assertDeepEqual(
    selectableMatchModes(4, "Hot Potato"),
    ["BR"],
    "4 players still play Hot Potato as BR",
  );
  assertDeepEqual(selectableMatchModes(2, "Tapping Race"), ["BR"], "2 players are BR only");
  assertDeepEqual(selectableMatchModes(3, "Tapping Race"), ["BR"], "3 players are BR only");
  assertDeepEqual(selectableMatchModes(5, "Tapping Race"), ["BR"], "5 players are BR only");
  assertDeepEqual(selectableMatchModes(6, "Lumber Cut"), ["BR"], "6 players are BR only");
  assertDeepEqual(
    selectableMatchModes(4, "Simon Says"),
    ["2v2", "BR"],
    "Simon Says offers 2v2 with 4 players",
  );
  assertDeepEqual(
    selectableMatchModes(4, "Perfection"),
    ["2v2", "BR"],
    "Perfection offers 2v2 with 4 players",
  );
  assertEqual(
    resolveMatchMode("2v2", 4, "Screen Painting"),
    "2v2",
    "Screen Painting keeps a legal 2v2 request",
  );

  assertEqual(resolveMatchMode("2v2", 4, "Tapping Race"), "2v2", "legal 2v2 is kept");
  assertEqual(resolveMatchMode("2v2", 3, "Tapping Race"), "BR", "3 players fall back to BR");
  assertEqual(resolveMatchMode("2v2", 5, "Tapping Race"), "BR", "5 players fall back to BR");
  assertEqual(resolveMatchMode("2v2", 4, "Hot Potato"), "BR", "Hot Potato falls back to BR");
  assertEqual(resolveMatchMode("1v1", 4, "Tapping Race"), "BR", "1v1 falls back to BR");
  assertEqual(resolveMatchMode("BR", 2, "Trivia"), "BR", "BR stays BR");

  assertDeepEqual(
    everyonePlaysRoster(["ada", "bea", "cal"]),
    ["ada", "bea", "cal"],
    "everyone stays on the roster",
  );
  assertDeepEqual(
    connectedPlayerIds([
      { id: "ada" },
      { id: "bea", isConnected: false },
      { id: "cal", isConnected: true },
    ]),
    ["ada", "cal"],
    "disconnected players leave the connected roster",
  );

  assertEqual(wheelCategories(false).length, 12, "dev-client wheel lists 12 games");
  assertEqual(wheelCategories(true).length, 11, "Expo Go hides Screen Painting");
  assertEqual(
    wheelCategories(false).includes("Rock Paper Scissors"),
    false,
    "the wheel does not list Rock Paper Scissors",
  );

  const catalogSource = readRepo("utils/miniGameCatalog.ts");
  const cardDockSource = readRepo("components/CardDock.tsx");
  const chartSource = readRepo("app/chart.tsx");
  const gameSource = readRepo("app/game.tsx");
  const practiceSource = readRepo("components/PracticeModal.tsx");
  const specialtySource = readRepo("constants/specialtyCards.ts");
  const devMenuSource = readRepo("utils/devMenu.ts");

  for (const [label, source] of [
    ["catalog", catalogSource],
    ["CardDock", cardDockSource],
    ["chart", chartSource],
    ["game", gameSource],
    ["practice", practiceSource],
  ] as const) {
    assert(
      !source.includes("Rock Paper Scissors") && !source.includes("RockPaperScissors"),
      `${label} has no Rock Paper Scissors reference`,
    );
    assert(!source.includes('"1v1"') && !source.includes("'1v1'"), `${label} does not offer 1v1`);
  }

  assert(cardDockSource.includes("selectableMatchModes"), "Wild Card reads shared mode options");
  assert(cardDockSource.includes("everyonePlaysRoster"), "Wild Card seats every connected player");
  assert(
    !cardDockSource.includes("toggleWildPlayerSelect"),
    "Wild Card has no partial-roster picker",
  );
  assert(
    !cardDockSource.includes("selectedWildPlayers"),
    "Wild Card does not keep a partial selected roster",
  );
  assert(
    specialtySource.includes("EVERY CONNECTED PLAYER PLAYS"),
    "Wild Card copy says everyone plays",
  );
  assert(
    !specialtySource.includes("AND PLAYERS"),
    "Wild Card copy no longer mentions picking players",
  );

  assert(chartSource.includes("devMenuModeOptions"), "DEV MODE reads shared mode options");
  assert(chartSource.includes("devMenuRoster"), "DEV MODE seats every connected player");
  assert(
    catalogSource.includes('"Screen Painting"'),
    "catalog still lists Screen Painting",
  );
  assertEqual(
    EXCLUDED_2V2_CATEGORIES.includes("Screen Painting"),
    false,
    "catalog allows Screen Painting in 2v2",
  );
  assertEqual(
    EXCLUDED_2V2_CATEGORIES.includes("Simon Says"),
    false,
    "catalog allows Simon Says in 2v2",
  );
  assertEqual(
    EXCLUDED_2V2_CATEGORIES.includes("Perfection"),
    false,
    "catalog allows Perfection in 2v2",
  );
  assertDeepEqual(
    [...EXCLUDED_2V2_CATEGORIES],
    ["Hot Potato"],
    "only Hot Potato stays excluded from 2v2",
  );
  assert(
    cardDockSource.includes("EXCLUDED_2V2_CATEGORIES"),
    "Wild Card hides BR-only games when 2v2 is selected",
  );
  assert(
    devMenuSource.includes("devMenuModeOptions"),
    "DEV MODE helpers live in devMenu",
  );
  assert(!chartSource.includes("toggleDevPlayer"), "DEV MODE has no partial-roster picker");
  assert(
    chartSource.includes("showsChartSitOutBanner"),
    "chart still keeps the sit-out waiting banner",
  );
  assert(
    gameSource.includes("A new mini-game is being played!"),
    "unknown mini-games still use the old-client fallback",
  );
}

runMiniGameCatalogTests();
