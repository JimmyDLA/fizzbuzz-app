import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isTwoVTwoTeamResult,
  parseGameResult,
  resultAvatarInitial,
  twoVTwoTeams,
} from "./gameResults";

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

const TEAM_PAYLOAD = {
  type: "leaderboard",
  mode: "2v2",
  title: "Balloon Sizes",
  teams: [
    {
      teamIndex: 0,
      teamLabel: "TEAM 1",
      members: [
        { playerId: "a", playerName: "Ada" },
        { playerId: "b", playerName: "Bea" },
      ],
      teamScore: 140,
      teamScoreLabel: "140%",
      isWinner: true,
    },
    {
      teamIndex: 1,
      teamLabel: "TEAM 2",
      members: [
        { playerId: "c", playerName: "Cal" },
        { playerId: "d", playerName: "Dee" },
      ],
      teamScore: 80,
      teamScoreLabel: "80%",
      isWinner: false,
    },
  ],
};

/** 2v2 team results parsing and the results screen contract. Run via `npm test`. */
export function runGameResultsTests(): void {
  assertEqual(parseGameResult(""), null, "empty payload is ignored");
  assertEqual(parseGameResult("{"), null, "invalid JSON is ignored");
  assertDeepEqual(parseGameResult('{"type":"leaderboard"}'), { type: "leaderboard" }, "object payload");

  assertEqual(isTwoVTwoTeamResult(TEAM_PAYLOAD), true, "2v2 teams payload is a team result");
  const teams = twoVTwoTeams(TEAM_PAYLOAD);
  assert(teams != null, "teams are normalized");
  assertEqual(teams.length, 2, "two team cards");
  assertEqual(teams[0].teamLabel, "TEAM 1", "team 1 label");
  assertEqual(teams[0].members.length, 2, "team 1 has both teammates");
  assertEqual(teams[0].teamScoreLabel, "140%", "team score label");
  assertEqual(teams[0].isWinner, true, "winning team");
  assertEqual(teams[1].isWinner, false, "losing team");

  const timeline = { ...TEAM_PAYLOAD, type: "timeline", title: "Trivia" };
  assertEqual(isTwoVTwoTeamResult(timeline), true, "timeline 2v2 also uses team cards");

  const tie = {
    ...TEAM_PAYLOAD,
    teams: TEAM_PAYLOAD.teams.map((team) => ({ ...team, isWinner: true })),
  };
  const tiedTeams = twoVTwoTeams(tie);
  assert(tiedTeams != null, "tie payload still has teams");
  assertEqual(tiedTeams.every((team) => team.isWinner), true, "a tie marks both teams as winners");

  assertEqual(
    isTwoVTwoTeamResult({ type: "leaderboard", title: "Taps", leaderboard: [] }),
    false,
    "BR leaderboard is not a team result",
  );
  assertEqual(
    isTwoVTwoTeamResult({ ...TEAM_PAYLOAD, teams: undefined }),
    false,
    "2v2 without teams falls back to player rows",
  );
  assertEqual(
    isTwoVTwoTeamResult({ type: "elimination", mode: "2v2", teams: TEAM_PAYLOAD.teams }),
    false,
    "elimination stays on the existing rows",
  );
  assertEqual(twoVTwoTeams({ mode: "BR", teams: TEAM_PAYLOAD.teams }), null, "BR ignores teams");
  assertEqual(resultAvatarInitial(" ada"), "A", "avatar uses the first visible letter");
  assertEqual(resultAvatarInitial(""), "?", "blank name still has an avatar mark");

  const resultsSource = readRepo("components/DynamicGameResults.tsx");
  assert(resultsSource.includes("isTwoVTwoTeamResult"), "results screen reads the 2v2 team helper");
  assert(resultsSource.includes("Team Score"), "2v2 cards show a single team score");
  assert(resultsSource.includes("WINNER"), "winning teams get a WINNER badge");
  assert(resultsSource.includes("visibleResultName"), "team names still go through the online mask");
  assert(resultsSource.includes("PlayerModerationActions"), "per-member moderation stays on the team card");
  assert(resultsSource.includes("resultAvatarInitial"), "teammates keep avatars on the team card");
  assert(
    resultsSource.includes("renderLeaderboard") && resultsSource.includes("renderTimeline"),
    "BR leaderboard and timeline rows stay available",
  );
}

runGameResultsTests();
