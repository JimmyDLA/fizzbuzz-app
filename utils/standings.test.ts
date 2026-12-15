import {
  BAR_STUB,
  BAR_TRACK,
  POINTS_INSIDE_MIN,
  barLength,
  barRowMetrics,
  barStaggerMs,
  mergeGameOver,
  normalizePodium,
  normalizeStandings,
  placeLabel,
  pointsPlacement,
  rankRows,
  rowAccessibilityLabel,
  rowIsViewer,
  rowsForBars,
  topScore,
  type PodiumEntry,
  type StandingEntry,
} from "./rounds";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertClose(actual: number, expected: number, label: string): void {
  if (Math.abs(actual - expected) > 1e-9) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${label}: expected ${right}, got ${left}`);
  }
}

function standing(
  sessionId: string,
  name: string,
  points: number,
  place: number,
  tied = false,
): StandingEntry {
  return { sessionId, name, points, place, tied };
}

/** Portrait bar helpers. Run via `npm test`. */
export function runStandingsTests(): void {
  assertEqual(BAR_TRACK, 348, "track is 348");
  assertEqual(BAR_STUB, 28, "stub is 28");
  assertEqual(POINTS_INSIDE_MIN, 84, "inside threshold is 84");

  assertEqual(barLength(12, 12, 348, 28), 348, "leader fills the track");
  assertEqual(barLength(12, 12, 348, 28), barLength(12, 12, 348, 28), "a tie with the leader is full width");
  assertClose(barLength(9, 12, 348, 28), 261, "9 of 12 is proportional");
  assertClose(barLength(5, 12, 348, 28), 145, "5 of 12 is proportional");
  assertEqual(barLength(0, 12, 348, 28), 28, "zero points is the stub");
  assertEqual(barLength(1, 100, 348, 28), 28, "a tiny score stays on the stub");
  assertEqual(barLength(-4, 10, 348, 28), 28, "a negative score is treated as zero");
  assertEqual(barLength(8, 0, 348, 28), 28, "a top score of 0 is the stub");
  assertEqual(barLength(0, 0, 348, 28), 28, "everyone at 0 gets the stub");
  assertEqual(barLength(3, -1, 348, 28), 28, "a negative top score is the stub");
  assertEqual(barLength(Number.NaN, 10, 348, 28), 28, "NaN score is the stub");
  assertEqual(barLength(5, 5, 200, 10), 200, "custom track");
  assertEqual(barLength(0, 5, 200, 10), 10, "custom stub");

  const tiedLeaders = rankRows([
    standing("max", "Max", 12, 1, true),
    standing("eva", "Eva", 12, 1, true),
  ]);
  assertEqual(
    barLength(tiedLeaders[0].points, topScore(tiedLeaders), 348, 28),
    barLength(tiedLeaders[1].points, topScore(tiedLeaders), 348, 28),
    "tied players get equal lengths",
  );

  assertEqual(pointsPlacement(84), "inside", "84 is inside");
  assertEqual(pointsPlacement(84.01), "inside", "just over 84 is inside");
  assertEqual(pointsPlacement(83.999), "outside", "just under 84 is outside");
  assertEqual(pointsPlacement(28), "outside", "the stub is outside");
  assertEqual(pointsPlacement(348), "inside", "a full bar is inside");
  assertEqual(pointsPlacement(0), "outside", "an empty length is outside");

  assertEqual(placeLabel(1, false), "1ST", "solo 1st");
  assertEqual(placeLabel(1, true), "CO-WINNERS", "tie for 1st is CO-WINNERS");
  assertEqual(placeLabel(2, false), "2ND", "solo 2nd");
  assertEqual(placeLabel(2, true), "T-2ND", "tie for 2nd");
  assertEqual(placeLabel(3, true), "T-3RD", "tie for 3rd");
  assertEqual(placeLabel(4, false), "4TH", "solo 4th");
  assertEqual(placeLabel(4, true), "T-4TH", "tie for 4th");
  assertEqual(placeLabel(11, true), "T-11TH", "teens stay TH");
  assertEqual(placeLabel(12, false), "12TH", "12th");
  assertEqual(placeLabel(13, false), "13TH", "13th");
  assertEqual(placeLabel(21, false), "21ST", "21st");
  assertEqual(placeLabel(22, true), "T-22ND", "tie for 22nd");
  assertEqual(placeLabel(23, false), "23RD", "23rd");
  assertEqual(placeLabel(111, false), "111TH", "111th");
  assertEqual(placeLabel(112, false), "112TH", "112th");
  assertEqual(placeLabel(113, false), "113TH", "113th");

  const ranked = rankRows([
    standing("sam", "Sam", 2, 6),
    standing("leo", "Leo", 5, 4),
    standing("max", "Max", 12, 1),
    standing("ana", "Ana", 5, 4),
    standing("eva", "Eva", 12, 1),
    standing("jim", "Jim", 7, 3),
  ]);
  assertDeepEqual(
    ranked.map((row) => ({
      sessionId: row.sessionId,
      place: row.place,
      tied: row.tied,
      points: row.points,
    })),
    [
      { sessionId: "eva", place: 1, tied: true, points: 12 },
      { sessionId: "max", place: 1, tied: true, points: 12 },
      { sessionId: "jim", place: 3, tied: false, points: 7 },
      { sessionId: "ana", place: 4, tied: true, points: 5 },
      { sessionId: "leo", place: 4, tied: true, points: 5 },
      { sessionId: "sam", place: 6, tied: false, points: 2 },
    ],
    "rankRows sorts by place then session id and skips the tied places",
  );
  assertEqual(placeLabel(ranked[0].place, ranked[0].tied), "CO-WINNERS", "ranked tie for 1st");
  assertEqual(placeLabel(ranked[3].place, ranked[3].tied), "T-4TH", "ranked tie for 4th");
  assertEqual(
    ranked.some((row) => row.place === 2),
    false,
    "a tie for 1st leaves no 2nd",
  );

  const byId = rankRows([
    standing("m", "Amy", 5, 1, true),
    standing("a", "Zoe", 5, 1, true),
  ]);
  assertDeepEqual(
    byId.map((row) => row.sessionId),
    ["a", "m"],
    "a tie breaks by session id, not by name",
  );

  const corrected = rankRows([standing("solo", "Ada", 4, 1, true)]);
  assertEqual(corrected[0].tied, false, "a seat alone in its place is not tied");
  assertEqual(placeLabel(corrected[0].place, corrected[0].tied), "1ST", "a lone 1st is not CO-WINNERS");

  const sameName: StandingEntry[] = [
    standing("sess-ada", "Ada", 8, 1),
    standing("sess-bea", "Ada", 2, 2),
  ];
  assertEqual(rowIsViewer(sameName[0], "sess-bea"), false, "the other Ada is not YOU");
  assertEqual(rowIsViewer(sameName[1], "sess-bea"), true, "YOU matches session id");
  assertEqual(rowIsViewer(sameName[1], ""), false, "an unknown session id matches nobody");
  assertEqual(rowIsViewer(sameName[0], "sess-ada"), true, "the viewer's own id matches");
  assertEqual(sameName[0].name, sameName[1].name, "the fixture really shares a name");

  assertEqual(
    rowAccessibilityLabel({ place: 1, tied: false, name: "Eva", points: 12 }, true),
    "First place, Eva, you, 12 points",
    "viewer in 1st",
  );
  assertEqual(
    rowAccessibilityLabel({ place: 1, tied: true, name: "Max", points: 12 }, true),
    "Tied for first place, Max, you, 12 points",
    "viewer tied for 1st",
  );
  assertEqual(
    rowAccessibilityLabel({ place: 4, tied: false, name: "Ana", points: 1 }, false),
    "Fourth place, Ana, 1 point",
    "one point is singular",
  );
  assertEqual(
    rowAccessibilityLabel({ place: 6, tied: false, name: "Sam", points: 0 }, false),
    "Sixth place, Sam, 0 points",
    "zero points",
  );

  const podium: PodiumEntry[] = [
    { place: 1, playerId: "max", name: "Max", score: 9 },
    { place: 1, playerId: "eva", name: "Eva", score: 9 },
    { place: 3, playerId: "jim", name: "Jim", score: 4 },
    { place: 4, playerId: "ana", name: "Ana", score: 1 },
  ];
  const fresh = [standing("zoe", "Zoe", 3, 1)];
  assertEqual(rowsForBars(fresh, podium)[0].sessionId, "zoe", "standings win over podium");
  assertEqual(rowsForBars(fresh, podium).length, 1, "podium is ignored when standings exist");

  const fallback = rowsForBars([], podium);
  assertDeepEqual(
    fallback.map((row) => ({
      sessionId: row.sessionId,
      name: row.name,
      points: row.points,
      place: row.place,
      tied: row.tied,
    })),
    [
      { sessionId: "eva", name: "Eva", points: 9, place: 1, tied: true },
      { sessionId: "max", name: "Max", points: 9, place: 1, tied: true },
      { sessionId: "jim", name: "Jim", points: 4, place: 3, tied: false },
      { sessionId: "ana", name: "Ana", points: 1, place: 4, tied: false },
    ],
    "empty standings fall back to podium, including a place above 3",
  );
  assertEqual(placeLabel(fallback[0].place, fallback[0].tied), "CO-WINNERS", "podium tie for 1st");
  assertEqual(rowIsViewer(fallback[1], "max"), true, "podium YOU uses playerId as session id");
  assertEqual(rowIsViewer(fallback[0], "max"), false, "the other co-winner is not YOU");
  assertDeepEqual(rowsForBars([], []), [], "both empty");
  assertDeepEqual(rowsForBars(undefined, undefined), [], "both missing");
  assertDeepEqual(rowsForBars(null, null), [], "both null");
  assertEqual(rowsForBars(undefined, podium).length, 4, "missing standings fall back");

  const podiumSchema = {
    toArray() {
      return [
        { place: 1, playerId: "a", name: "Ada", score: 3 },
        { place: 4, playerId: "b", name: "Bea", score: 1 },
        { place: 12, playerId: "c", name: "Cy", score: 0 },
        { place: 0, playerId: "d", name: "Dee", score: 1 },
        { place: 2.5, playerId: "e", name: "Eve", score: 1 },
        { place: 2, playerId: "", name: "No", score: 1 },
      ];
    },
  };
  assertDeepEqual(
    normalizePodium(podiumSchema).map((entry) => entry.place),
    [1, 4, 12],
    "normalization keeps places above 3 and drops the rest",
  );

  const standingsSchema = {
    toArray() {
      return [
        { sessionId: "b", name: "Bea", points: 2, place: 2, tied: false },
        { sessionId: "a", name: "Ada", points: 9, place: 1, tied: true },
        { sessionId: "", name: "No", points: 1, place: 3, tied: false },
        { playerId: "c", name: "Cy", score: 4, place: 3 },
      ];
    },
  };
  assertDeepEqual(
    normalizeStandings(standingsSchema).map((row) => ({
      sessionId: row.sessionId,
      points: row.points,
      place: row.place,
    })),
    [
      { sessionId: "b", points: 2, place: 2 },
      { sessionId: "a", points: 9, place: 1 },
      { sessionId: "c", points: 4, place: 3 },
    ],
    "standings keep server order and accept a podium-shaped row",
  );
  assertEqual(normalizeStandings(undefined).length, 0, "missing standings");

  const merged = mergeGameOver(
    {
      roundCount: 10,
      totalRounds: 10,
      podium,
      standings: fallback,
      hostPlayerId: "eva",
    },
    {
      roundCount: 0,
      totalRounds: 0,
      podium: [],
      standings: [],
      hostPlayerId: "",
    },
  );
  assertEqual(merged.standings.length, fallback.length, "an empty patch keeps standings");
  assertEqual(merged.hostPlayerId, "eva", "an empty host id keeps the previous host");
  assertEqual(merged.podium.length, podium.length, "an empty patch keeps the podium");

  assertEqual(barRowMetrics(2).barHeight, 44, "2 players");
  assertEqual(barRowMetrics(3).rowGap, 18, "3 players");
  assertEqual(barRowMetrics(4).barHeight, 36, "4 players");
  assertEqual(barRowMetrics(6).nameSize, 15, "6 players");
  assertEqual(barRowMetrics(7).barHeight, 26, "7 players");
  assertEqual(barRowMetrics(10).rowGap, 7, "10 players");
  assertEqual(barRowMetrics(11).barHeight, 24, "11 players");
  assertEqual(barRowMetrics(12).rowGap, 6, "12 players");
  assertEqual(barStaggerMs(11), 70, "stagger under 12");
  assertEqual(barStaggerMs(12), 45, "12 player stagger");
}

runStandingsTests();
