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
  assertEqual(teams[0].members[0].scoreValue, undefined, "older payloads omit member scoreValue");
  assertEqual(teams[0].members[0].scoreLabel, undefined, "older payloads omit member scoreLabel");
  assertEqual(teams[0].teamScoreLabel, "140%", "team score label");
  assertEqual(teams[0].isWinner, true, "winning team");
  assertEqual(teams[1].isWinner, false, "losing team");

  const scored = {
    ...TEAM_PAYLOAD,
    title: "FINAL TAP COUNTS",
    teams: [
      {
        ...TEAM_PAYLOAD.teams[0],
        members: [
          { playerId: "a", playerName: "Ada", scoreValue: 42, scoreLabel: "42 Taps" },
          { playerId: "b", playerName: "Bea", scoreValue: 0, scoreLabel: "0 Taps" },
        ],
      },
      {
        ...TEAM_PAYLOAD.teams[1],
        members: [
          { playerId: "c", playerName: "Cal", scoreValue: 18.5, scoreLabel: "18.5%" },
          { playerId: "d", playerName: "Dee", scoreLabel: "DNF" },
        ],
      },
    ],
  };
  const scoredTeams = twoVTwoTeams(scored);
  assert(scoredTeams != null, "scored 2v2 payload still has teams");
  assertEqual(scoredTeams[0].members[0].scoreValue, 42, "member scoreValue is parsed");
  assertEqual(scoredTeams[0].members[0].scoreLabel, "42 Taps", "member scoreLabel is parsed");
  assertEqual(scoredTeams[0].members[1].scoreValue, 0, "a zero member score is kept");
  assertEqual(scoredTeams[0].members[1].scoreLabel, "0 Taps", "a zero member score label is kept");
  assertEqual(scoredTeams[1].members[0].scoreValue, 18.5, "fractional member scores are kept");
  assertEqual(scoredTeams[1].members[1].scoreValue, undefined, "scoreLabel can stand alone");
  assertEqual(scoredTeams[1].members[1].scoreLabel, "DNF", "scoreLabel without scoreValue is kept");

  const messyScores = {
    ...TEAM_PAYLOAD,
    teams: [
      {
        ...TEAM_PAYLOAD.teams[0],
        members: [
          {
            playerId: "a",
            playerName: "Ada",
            scoreValue: "42",
            scoreLabel: 42,
          },
          {
            playerId: "b",
            playerName: "Bea",
            scoreValue: Number.NaN,
            scoreLabel: "   ",
          },
        ],
      },
      {
        ...TEAM_PAYLOAD.teams[1],
        members: [
          {
            playerId: "c",
            playerName: "Cal",
            scoreValue: Number.POSITIVE_INFINITY,
            scoreLabel: "",
          },
          {
            playerId: "d",
            playerName: "Dee",
            scoreValue: null,
            scoreLabel: null,
          },
        ],
      },
    ],
  };
  const messyTeams = twoVTwoTeams(messyScores);
  assert(messyTeams != null, "invalid member scores still yield team cards");
  assertEqual(messyTeams[0].members[0].scoreValue, undefined, "string scoreValue is ignored");
  assertEqual(messyTeams[0].members[0].scoreLabel, undefined, "numeric scoreLabel is ignored");
  assertEqual(messyTeams[0].members[1].scoreValue, undefined, "NaN scoreValue is ignored");
  assertEqual(messyTeams[0].members[1].scoreLabel, undefined, "blank scoreLabel is ignored");
  assertEqual(messyTeams[1].members[0].scoreValue, undefined, "Infinity scoreValue is ignored");
  assertEqual(messyTeams[1].members[0].scoreLabel, undefined, "empty scoreLabel is ignored");
  assertEqual(messyTeams[1].members[1].scoreValue, undefined, "null scoreValue is ignored");
  assertEqual(messyTeams[1].members[1].scoreLabel, undefined, "null scoreLabel is ignored");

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
  assert(resultsSource.includes("member.scoreLabel"), "2v2 member rows render the individual score label");
  assert(resultsSource.includes("shrink-0 ml-2"), "member score labels stay right-aligned beside the name");
  assert(resultsSource.includes("flex-1 min-w-0"), "member names truncate instead of colliding with scores");
  assert(
    resultsSource.includes("renderLeaderboard") && resultsSource.includes("renderTimeline"),
    "BR leaderboard and timeline rows stay available",
  );

  const gameSource = readRepo("app/game.tsx");
  assert(gameSource.includes("resultsScrollContent"), "results board uses a dedicated scroll content style");
  assert(gameSource.includes("paddingTop: 28"), "results title has room below the card's top inner border");
  assert(
    !/resultsScrollContent:[\s\S]*justifyContent:\s*[\"']center[\"']/.test(gameSource),
    "tall 2v2 results are not vertically centered inside the card",
  );
}

runGameResultsTests();
