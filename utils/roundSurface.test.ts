import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STAKE_YOUR_CLAIM, MINI_GAME_CATEGORIES } from "./miniGameCatalog";
import { screenForSeat, seatRole } from "./matchRoute";
import {
  miniGameSurface,
  showsChartSitOutBanner,
  showsStakeYourClaimUi,
} from "./roundSurface";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: boolean, label: string): void {
  if (!condition) throw new Error(label);
}

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

const CONTESTANTS = ["jimmydla90", "jimmy-dla"] as const;
const SIT_OUT = "daniela";

export function runRoundSurfaceTests(): void {
  assertEqual(
    seatRole(SIT_OUT, CONTESTANTS),
    "sitting-out",
    "Daniela sits out the Stake Your Claim round",
  );
  assertEqual(
    seatRole("jimmydla90", CONTESTANTS),
    "playing",
    "a selected contestant is playing",
  );
  assertEqual(
    screenForSeat("playing", "sitting-out", "online"),
    "/chart",
    "online sit-out stays on the Game Chart",
  );
  assertEqual(
    screenForSeat("playing", "sitting-out", "party"),
    "/chart",
    "party sit-out stays on the Game Chart",
  );
  assertEqual(
    screenForSeat("playing", "playing", "online"),
    "/game",
    "online contestant enters the game screen",
  );
  assertEqual(
    screenForSeat("playing", "playing", "party"),
    "/game",
    "party contestant enters the game screen",
  );

  for (const kind of ["online", "party"] as const) {
    assertEqual(
      miniGameSurface({ gamePhase: "playing", amISelected: false }),
      "none",
      `${kind} sit-out does not mount a live mini-game`,
    );
    assertEqual(
      showsChartSitOutBanner("playing", false),
      true,
      `${kind} sit-out sees the chart sit-out banner`,
    );
    assertEqual(
      miniGameSurface({ gamePhase: "playing", amISelected: true }),
      "game",
      `${kind} contestant mounts the live mini-game`,
    );
    assertEqual(
      showsChartSitOutBanner("playing", true),
      false,
      `${kind} contestant does not see the sit-out banner`,
    );
  }

  assertEqual(
    showsStakeYourClaimUi({
      isPractice: false,
      viewerId: SIT_OUT,
      selectedPlayers: CONTESTANTS,
    }),
    false,
    "sitting-out Daniela does not render Stake Your Claim",
  );
  assertEqual(
    showsStakeYourClaimUi({
      isPractice: false,
      viewerId: "jimmydla90",
      selectedPlayers: CONTESTANTS,
    }),
    true,
    "contestant jimmydla90 renders Stake Your Claim",
  );
  assertEqual(
    showsStakeYourClaimUi({
      isPractice: false,
      viewerId: "jimmy-dla",
      selectedPlayers: CONTESTANTS,
    }),
    true,
    "contestant JIMMY DLA renders Stake Your Claim",
  );
  assertEqual(
    showsStakeYourClaimUi({
      isPractice: true,
      viewerId: SIT_OUT,
      selectedPlayers: [],
    }),
    true,
    "practice still renders Stake Your Claim",
  );
  assertEqual(
    showsStakeYourClaimUi({
      isPractice: false,
      viewerId: null,
      selectedPlayers: CONTESTANTS,
    }),
    true,
    "an unresolved live viewer keeps the board until the seat is known",
  );

  assertEqual(
    miniGameSurface({
      gamePhase: "chart",
      amISelected: false,
      isPractice: true,
    }),
    "practice",
    "practice is independent of the live sit-out seat",
  );
  assertEqual(
    showsChartSitOutBanner("chart", false),
    false,
    "the chart phase itself does not show the in-round sit-out banner",
  );
  assertEqual(
    miniGameSurface({ gamePhase: "countdown", amISelected: true }),
    "none",
    "countdown stays on the prepare screen",
  );

  for (const category of MINI_GAME_CATEGORIES) {
    assertEqual(
      miniGameSurface({ gamePhase: "playing", amISelected: false }),
      "none",
      `${category} sit-out does not mount the mini-game`,
    );
    assertEqual(
      showsChartSitOutBanner("playing", false),
      true,
      `${category} sit-out uses the same chart banner`,
    );
  }

  const chartSource = readRepo("app/chart.tsx");
  assert(
    !chartSource.includes("StakeYourClaimUI"),
    "Game Chart does not mount Stake Your Claim for sitting-out players",
  );
  assert(
    !chartSource.includes("spectatingClaim"),
    "Game Chart has no Stake Your Claim spectator layout",
  );
  assert(
    chartSource.includes("showsChartSitOutBanner"),
    "Game Chart uses the shared sit-out banner rule",
  );
  assert(
    chartSource.includes("WAITING IN CHART LOBBY"),
    "sitting-out players still see the chart lobby wait card",
  );

  const gameSource = readRepo("app/game.tsx");
  assert(
    gameSource.includes("StakeYourClaimUI"),
    "contestants still play Stake Your Claim on the game screen",
  );
  assert(
    gameSource.includes(`case STAKE_YOUR_CLAIM:`),
    "the game router still mounts Stake Your Claim for the live category",
  );

  const practiceSource = readRepo("components/PracticeModal.tsx");
  assert(
    practiceSource.includes("StakeYourClaimUI"),
    "practice still mounts Stake Your Claim",
  );

  const claimUi = readRepo("components/games/StakeYourClaimUI.tsx");
  assert(
    claimUi.includes("showsStakeYourClaimUi"),
    "Stake Your Claim UI hides itself for a sitting-out viewer",
  );

  assertEqual(STAKE_YOUR_CLAIM, "Stake Your Claim", "category name stays stable");
}

runRoundSurfaceTests();
