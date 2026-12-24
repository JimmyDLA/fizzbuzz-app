import {
  EXCLUDED_2V2_CATEGORIES,
  MINI_GAME_CATEGORIES,
  MINI_GAME_SCREEN,
  STAKE_YOUR_CLAIM,
  categoryAllowsMode,
  wheelCategories,
} from "./miniGameCatalog";
import {
  GRID_COLS,
  GRID_ROWS,
  REVEAL_GRID_AT_MS,
  REVEAL_LABELS_AT_MS,
  REVEAL_TALLY_END_MS,
  REVEAL_TALLY_START_MS,
  REVEAL_WINDOW_MS,
  SECTION_FILLS,
  SHARED_MARKER_SEPARATION,
  boardPixelSize,
  canClaimSection,
  claimBlockedAfterReconnect,
  claimBoardMaxBox,
  claimLockAfterPayload,
  fitClaimBoard,
  layoutAllClaimMarkers,
  layoutClaimMarkers,
  markerInitials,
  PICK_STAKE_FADE_MS,
  PICK_STAKE_HOLD_MS,
  PICK_STAKE_LABEL,
  PICK_STAKE_REDUCE_HOLD_MS,
  PICK_STAKE_TOTAL_MS,
  parseStakePayload,
  pickMessage,
  pickStakeCue,
  pickStakeCueKey,
  revealBadgeCell,
  revealBadgeCopy,
  revealFrame,
  scoreChips,
  cellLineInk,
  sectionAtPoint,
  sectionFill,
  sectionPointsLabel,
  sectionRankLabel,
  stakeViewForPlayer,
  visibleClaimMarkers,
  wallInk,
  type BoardMetrics,
  type ClaimPlayer,
} from "./stakeYourClaim";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: boolean, label: string): void {
  if (!condition) throw new Error(label);
}

function quadrantGrid(): number[] {
  const cells = new Array<number>(GRID_COLS * GRID_ROWS);
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      cells[row * GRID_COLS + col] = (col < 4 ? 0 : 1) + (row < 6 ? 0 : 2);
    }
  }
  return cells;
}

function metrics(cell: number, wall: number): BoardMetrics {
  return { cols: GRID_COLS, rows: GRID_ROWS, cellWidth: cell, cellHeight: cell, wall };
}

/** Walls, marker stacks, reveal scores, and the wheel entry. Run via `npm test`. */
export function runStakeYourClaimTests(): void {
  const cells = quadrantGrid();
  const board = metrics(40, 8);
  const half = board.wall / 2;

  // Interior of each quadrant.
  assertEqual(sectionAtPoint(cells, board, board.wall + 20, board.wall + 20), 0, "top-left interior");
  assertEqual(sectionAtPoint(cells, board, board.wall + 4 * 40 + 20, board.wall + 20), 1, "top-right interior");
  assertEqual(sectionAtPoint(cells, board, board.wall + 20, board.wall + 6 * 40 + 20), 2, "bottom-left interior");
  assertEqual(
    sectionAtPoint(cells, board, board.wall + 4 * 40 + 20, board.wall + 6 * 40 + 20),
    3,
    "bottom-right interior",
  );

  // Vertical wall between col 3 and col 4, and the horizontal wall between row 5 and 6.
  const verticalWallX = board.wall + 4 * 40;
  assertEqual(sectionAtPoint(cells, board, verticalWallX, board.wall + 20), null, "vertical wall center");
  assertEqual(
    sectionAtPoint(cells, board, verticalWallX - 1, board.wall + 20),
    null,
    "vertical wall inside the left cell",
  );
  assertEqual(
    sectionAtPoint(cells, board, verticalWallX - half - 1, board.wall + 20),
    0,
    "just clear of the vertical wall",
  );
  const horizontalWallY = board.wall + 6 * 40;
  assertEqual(sectionAtPoint(cells, board, board.wall + 20, horizontalWallY), null, "horizontal wall center");
  assertEqual(
    sectionAtPoint(cells, board, board.wall + 20, horizontalWallY + half - 0.1),
    null,
    "horizontal wall inside the lower cell",
  );

  // Outer border, including the corner and a fractional wall.
  assertEqual(sectionAtPoint(cells, board, 0, 20), null, "left border");
  assertEqual(sectionAtPoint(cells, board, 20, 0), null, "top border");
  assertEqual(sectionAtPoint(cells, board, board.wall - 0.1, 40), null, "border edge");
  const size = boardPixelSize(board);
  assertEqual(sectionAtPoint(cells, board, size.width - 1, 40), null, "right border");
  assertEqual(sectionAtPoint(cells, board, 40, size.height - 1), null, "bottom border");
  assertEqual(sectionAtPoint(cells, board, -4, 40), null, "outside");
  assertEqual(sectionAtPoint(cells, board, Number.NaN, 10), null, "non-finite");

  const oddWall = metrics(20, 5);
  const oddCells = [0, 1];
  const oddBoard: BoardMetrics = { ...oddWall, cols: 2, rows: 1 };
  const oddBoundary = oddBoard.wall + oddBoard.cellWidth;
  assertEqual(sectionAtPoint(oddCells, oddBoard, oddBoundary, oddBoard.wall + 10), null, "odd wall center");
  assertEqual(
    sectionAtPoint(oddCells, oddBoard, oddBoundary - oddBoard.wall / 2 - 0.2, oddBoard.wall + 10),
    0,
    "odd wall leaves an interior",
  );

  // Same-section edges are not walls, so the shared boundary still claims.
  const openCells = [0, 0];
  assertEqual(
    sectionAtPoint(openCells, oddBoard, oddBoundary, oddBoard.wall + 10),
    0,
    "same section boundary claims",
  );

  assertEqual(pickMessage(null), null, "wall tap builds no message");
  assertEqual(pickMessage(1.5), null, "fractional section is ignored");
  assertEqual(pickMessage(4), null, "section 4 is ignored");
  assertEqual(pickMessage(0)?.action, "pick", "pick action name");

  assert(PICK_STAKE_TOTAL_MS < 2000, "the pick cue finishes in under 2 seconds");
  assertEqual(PICK_STAKE_TOTAL_MS, PICK_STAKE_HOLD_MS + PICK_STAKE_FADE_MS, "hold plus fade is the cue");
  assert(PICK_STAKE_REDUCE_HOLD_MS < 2000, "reduce motion hides the cue in under 2 seconds");
  const cueStart = pickStakeCue({ phase: "picking", elapsedMs: 0, reduceMotion: false });
  assertEqual(cueStart.visible, true, "picking shows the cue");
  assertEqual(cueStart.text, PICK_STAKE_LABEL, "cue copy");
  assertEqual(cueStart.text, "Pick a Stake", "cue reads Pick a Stake");
  assertEqual(cueStart.opacity, 1, "the cue holds fully opaque");
  assertEqual(cueStart.pointerEvents, "none", "the cue does not block taps");
  const cueFade = pickStakeCue({
    phase: "picking",
    elapsedMs: PICK_STAKE_HOLD_MS + PICK_STAKE_FADE_MS / 2,
    reduceMotion: false,
  });
  assertEqual(cueFade.visible, true, "the cue is still up during the fade");
  assert(cueFade.opacity > 0 && cueFade.opacity < 1, "the cue fades");
  assertEqual(cueFade.pointerEvents, "none", "a fading cue still does not block taps");
  const cueDone = pickStakeCue({
    phase: "picking",
    elapsedMs: PICK_STAKE_TOTAL_MS,
    reduceMotion: false,
  });
  assertEqual(cueDone.visible, false, "the cue is gone by 1.5 seconds");
  assertEqual(
    pickStakeCue({ phase: "reveal", elapsedMs: 200, reduceMotion: false }).visible,
    false,
    "leaving pick dismisses the cue immediately",
  );
  assertEqual(
    pickStakeCue({ phase: "intro", elapsedMs: 0, reduceMotion: false }).visible,
    false,
    "intro does not show the cue",
  );
  const still = pickStakeCue({ phase: "picking", elapsedMs: 400, reduceMotion: true });
  assertEqual(still.visible, true, "reduce motion shows the cue");
  assertEqual(still.opacity, 1, "reduce motion does not fade");
  assertEqual(
    pickStakeCue({
      phase: "picking",
      elapsedMs: PICK_STAKE_REDUCE_HOLD_MS,
      reduceMotion: true,
    }).visible,
    false,
    "reduce motion hides the cue cleanly",
  );
  assertEqual(pickStakeCueKey("picking", 1), "picking:1", "round 1 starts a cue");
  assertEqual(pickStakeCueKey("picking", 2), "picking:2", "round 2 starts a new cue");
  assert(pickStakeCueKey("picking", 1) !== pickStakeCueKey("picking", 2), "each pick round re-triggers");
  assertEqual(pickStakeCueKey("reveal", 1), null, "reveal does not keep a cue clock");
  assertEqual(pickMessage(3)?.sectionId, 3, "section 3 is a claim");

  const openClaim = {
    phase: "picking",
    yourPick: null,
    lockedSection: null,
    viewerSelected: true,
    viewerConnected: true,
    blockedRound: null,
    round: 1,
  };
  assertEqual(canClaimSection(openClaim), true, "open pick");
  assertEqual(canClaimSection({ ...openClaim, phase: "intro" }), false, "intro ignores taps");
  assertEqual(canClaimSection({ ...openClaim, phase: "reveal" }), false, "reveal ignores taps");
  assertEqual(canClaimSection({ ...openClaim, yourPick: 2 }), false, "server pick is final");
  assertEqual(canClaimSection({ ...openClaim, lockedSection: 1 }), false, "optimistic lock is final");
  assertEqual(canClaimSection({ ...openClaim, viewerSelected: false }), false, "spectator cannot pick");
  assertEqual(canClaimSection({ ...openClaim, viewerConnected: false }), false, "disconnect cannot pick");
  assertEqual(canClaimSection({ ...openClaim, blockedRound: 1 }), false, "rejoin is blocked this round");

  assertEqual(
    claimLockAfterPayload(null, { phase: "picking", round: 2, yourPick: null }, null)?.sectionId,
    undefined,
    "no lock before a tap",
  );
  const held = claimLockAfterPayload(
    { round: 2, sectionId: 1 },
    { phase: "picking", round: 2, yourPick: null },
    null,
  );
  assertEqual(held?.sectionId, 1, "optimistic lock stays until the server answers");
  assertEqual(
    claimLockAfterPayload(held, { phase: "picking", round: 2, yourPick: 1 }, null)?.sectionId,
    1,
    "server echo keeps the lock",
  );
  assertEqual(
    claimLockAfterPayload(held, { phase: "picking", round: 2, yourPick: null }, 1),
    null,
    "a cleared pick is a forfeit",
  );
  assertEqual(
    claimLockAfterPayload(held, { phase: "reveal", round: 2, yourPick: 1 }, 1)?.sectionId,
    1,
    "reveal keeps the local claim",
  );
  assertEqual(
    claimLockAfterPayload(held, { phase: "intro", round: 3, yourPick: null }, null),
    null,
    "the next round clears the claim",
  );
  assertEqual(
    claimBlockedAfterReconnect({
      wasConnected: false,
      connected: true,
      phase: "picking",
      yourPick: null,
      round: 3,
    }),
    3,
    "rejoin during picking blocks the round",
  );
  assertEqual(
    claimBlockedAfterReconnect({
      wasConnected: true,
      connected: true,
      phase: "picking",
      yourPick: null,
      round: 3,
    }),
    null,
    "staying connected does not block",
  );
  assertEqual(
    claimBlockedAfterReconnect({
      wasConnected: false,
      connected: true,
      phase: "reveal",
      yourPick: null,
      round: 3,
    }),
    null,
    "rejoin during reveal is not a new block",
  );

  const players = Array.from({ length: 12 }, (_, index) => `p${index}`);
  const tight = new Array<number>(GRID_COLS * GRID_ROWS).fill(1);
  for (let i = 0; i < 10; i++) tight[i] = 0;
  const stacked = layoutClaimMarkers(tight, GRID_COLS, 0, players);
  assertEqual(stacked.length, 12, "twelve markers on a 10-cell section");
  const seenPlayers = new Set(stacked.map((marker) => marker.playerId));
  assertEqual(seenPlayers.size, 12, "every player is placed");
  const perCell = new Map<number, typeof stacked>();
  for (const marker of stacked) {
    assertEqual(tight[marker.cellIndex], 0, "marker stays inside the claimed section");
    assertEqual(marker.col, marker.cellIndex % GRID_COLS, "marker column");
    assertEqual(marker.row, Math.floor(marker.cellIndex / GRID_COLS), "marker row");
    assert(Math.abs(marker.dx) <= 0.35 && Math.abs(marker.dy) <= 0.35, "offset stays in the cell");
    const group = perCell.get(marker.cellIndex) ?? [];
    group.push(marker);
    perCell.set(marker.cellIndex, group);
  }
  assert(perCell.size <= 10, "stack uses only the section cells");
  let shared = 0;
  for (const group of perCell.values()) {
    assert(group.length <= 2, "a 10-cell section stacks at most two deep for 12 players");
    if (group.length < 2) continue;
    shared++;
    const distance = Math.hypot(group[0].dx - group[1].dx, group[0].dy - group[1].dy);
    assert(distance >= SHARED_MARKER_SEPARATION - 0.001, "shared markers are offset apart");
    assert(group[0].dx !== group[1].dx || group[0].dy !== group[1].dy, "shared offsets differ");
  }
  assertEqual(shared, 2, "the two extra players each share a cell");

  const roomy = new Array<number>(GRID_COLS * GRID_ROWS).fill(3);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) roomy[row * GRID_COLS + col] = 2;
  }
  const spread = layoutClaimMarkers(roomy, GRID_COLS, 2, players);
  assertEqual(spread.length, 12, "twelve markers in a roomy section");
  assertEqual(new Set(spread.map((marker) => marker.cellIndex)).size, 12, "roomy markers do not share cells");
  for (const marker of spread) {
    assertEqual(marker.dx, 0, "solo cell is centered");
    assertEqual(marker.dy, 0, "solo cell has no vertical offset");
    assertEqual(roomy[marker.cellIndex], 2, "roomy marker section");
  }

  const picks: Record<string, number | null> = {};
  for (let i = 0; i < 12; i++) picks[players[i]] = i < 6 ? 0 : 1;
  picks.p3 = null;
  const mixedCells = new Array<number>(96).fill(2);
  for (let i = 0; i < 20; i++) mixedCells[i] = 0;
  for (let i = 20; i < 40; i++) mixedCells[i] = 1;
  const mixed = layoutAllClaimMarkers(mixedCells, GRID_COLS, picks, players);
  assertEqual(mixed.length, 11, "a null pick draws no marker");
  assertEqual(mixed.filter((marker) => marker.sectionId === 0).length, 5, "section 0 keeps its claims");
  assertEqual(mixed.filter((marker) => marker.sectionId === 1).length, 6, "section 1 keeps its claims");
  assertEqual(layoutClaimMarkers(mixedCells, GRID_COLS, 0, []).length, 0, "no players, no markers");

  assertEqual(markerInitials(["Amy", "Bea"]).join(","), "A,B", "unique initials");
  assertEqual(markerInitials(["Amy", "Ann"]).join(","), "AM,AN", "shared initials expand");

  const roster: ClaimPlayer[] = [
    { id: "a", name: "Ada", gameScore: 5 },
    { id: "b", name: "Bea", gameScore: 3 },
    { id: "c", name: "Cal", gameScore: 1 },
    { id: "d", name: "Dee", gameScore: 1 },
  ];
  const teams = scoreChips({
    mode: "2v2",
    players: roster,
    selectedIds: ["a", "b", "c", "d"],
    scores: { a: 5, b: 3, c: 1, d: 1 },
    viewerId: "b",
  });
  assertEqual(teams.length, 2, "2v2 shows two team totals");
  assertEqual(teams[0].score, 8, "team one sums both players");
  assertEqual(teams[1].score, 2, "team two sums both players");
  assertEqual(teams[0].label, "Ada & Bea", "team one names");
  assertEqual(teams[0].isYou, true, "viewer sits on team one");
  assertEqual(teams[1].isYou, false, "viewer is not on team two");
  assertEqual(sectionPointsLabel(5), "+5", "largest points label");
  assertEqual(sectionRankLabel(1), "#1", "largest rank label");
  assertEqual(sectionPointsLabel(1), "+1", "smallest points label");

  const brPlayers: ClaimPlayer[] = players.map((id, index) => ({
    id,
    name: index % 2 === 0 ? `A${index}` : `B${index}`,
    gameScore: index,
  }));
  const brScores: Record<string, number> = {};
  for (const player of brPlayers) brScores[player.id] = player.gameScore ?? 0;
  delete brScores.p11;
  const br = scoreChips({
    mode: "BR",
    players: brPlayers,
    selectedIds: players,
    scores: brScores,
    viewerId: "p0",
  });
  assertEqual(br.length, 12, "BR keeps a chip per player");
  assertEqual(br[0].score, 0, "first BR score");
  assertEqual(br[11].score, 11, "missing score falls back to gameScore");
  assertEqual(br[0].isYou, true, "BR marks the viewer");
  assertEqual(new Set(br.map((chip) => chip.key)).size, 12, "BR chips are distinct");
  assertEqual(
    scoreChips({
      mode: "2v2",
      players: roster.slice(0, 2),
      selectedIds: ["a", "b"],
      scores: { a: 4, b: 1 },
      viewerId: "a",
    }).length,
    2,
    "a short 2v2 roster stays individual",
  );

  assertEqual(REVEAL_WINDOW_MS, 5000, "reveal window is 5 seconds");
  assert(REVEAL_GRID_AT_MS < REVEAL_TALLY_START_MS, "squares appear before the count");
  assert(REVEAL_TALLY_END_MS <= REVEAL_LABELS_AT_MS, "the count finishes before the badges");
  assert(REVEAL_LABELS_AT_MS < REVEAL_WINDOW_MS, "badges land inside the window");

  const beforeGrid = revealFrame(0, false);
  assertEqual(beforeGrid.showGridLines, false, "territories lead the reveal");
  assertEqual(beforeGrid.showTally, false, "the count waits for the squares");
  assertEqual(beforeGrid.tally, 0, "tally is 0 before it starts");
  assertEqual(beforeGrid.showLabels, false, "badges wait");
  assertEqual(beforeGrid.showMarkers, true, "claim markers are on screen when reveal starts");

  const gridOn = revealFrame(REVEAL_GRID_AT_MS, false);
  assertEqual(gridOn.showGridLines, true, "square grid draws in");
  assertEqual(gridOn.showTally, false, "count has not started with the grid");
  assertEqual(gridOn.showMarkers, true, "markers stay up while the squares draw");

  const mid = revealFrame(REVEAL_TALLY_START_MS + 800, false);
  assert(mid.tally > 0 && mid.tally < 1, "tally is in progress during the count");
  assertEqual(mid.showTally, true, "the counting badge is up");
  assertEqual(mid.showLabels, false, "badges stay hidden during the count");
  assertEqual(mid.showMarkers, true, "markers stay up during the count");

  const counted = revealFrame(REVEAL_TALLY_END_MS, false);
  assertEqual(counted.tally, 1, "count is finished");
  assertEqual(counted.showLabels, false, "badges wait until the count has settled");
  assertEqual(counted.showTally, true, "the count stays after it finishes");

  const labeled = revealFrame(REVEAL_LABELS_AT_MS, false);
  assertEqual(labeled.showLabels, true, "rank and points are up");
  assertEqual(labeled.showTally, true, "the cell count stays with the rank");
  assertEqual(labeled.showMarkers, true, "markers stay with the badges");
  const finale = revealFrame(REVEAL_WINDOW_MS - 1, false);
  assertEqual(finale.showGridLines, true, "grid holds to the end");
  assertEqual(finale.showLabels, true, "badges hold to the end");
  assertEqual(finale.showTally, true, "the count holds to the end");
  assertEqual(finale.showMarkers, true, "markers hold to the end");
  assertEqual(finale.tally, 1, "the full count holds to the end");
  const countingCopy = revealBadgeCopy({
    cellCount: 40,
    tally: 0.5,
    showLabels: false,
    rank: 1,
    points: 5,
  });
  assertEqual(countingCopy.count, "20", "the count animates");
  assertEqual(countingCopy.detail, null, "points wait during the count");
  const combinedCopy = revealBadgeCopy({
    cellCount: 40,
    tally: 1,
    showLabels: true,
    rank: 1,
    points: 5,
  });
  assertEqual(combinedCopy.count, "40", "the final cell count stays on the badge");
  assertEqual(combinedCopy.detail, "+5", "the badge shows the points");
  assertEqual(
    revealBadgeCopy({
      cellCount: 24,
      tally: 1,
      showLabels: true,
      rank: 2,
      points: 3,
    }).detail,
    "+3",
    "rank 2 badge is points only",
  );
  assertEqual(
    revealBadgeCopy({
      cellCount: 18,
      tally: 1,
      showLabels: true,
      rank: 3,
      points: 2,
    }).detail,
    "+2",
    "rank 3 badge is points only",
  );
  assertEqual(
    revealBadgeCopy({
      cellCount: 14,
      tally: 1,
      showLabels: true,
      rank: 4,
      points: 1,
    }).detail,
    "+1",
    "rank 4 badge is points only",
  );

  const skipped = revealFrame(0, true);
  assertEqual(skipped.showGridLines, true, "reduce motion shows the squares");
  assertEqual(skipped.showLabels, true, "reduce motion shows the badges");
  assertEqual(skipped.showMarkers, true, "reduce motion shows the markers");
  assertEqual(skipped.tally, 1, "reduce motion shows the full count");

  assertEqual(new Set(SECTION_FILLS).size, SECTION_FILLS.length, "the four sections use different fills");
  assertEqual(sectionFill(0, false), SECTION_FILLS[0], "section 0 fill");
  assertEqual(sectionFill(3, false), SECTION_FILLS[3], "section 3 fill");
  assert(sectionFill(1, true) !== sectionFill(1, false), "a claim lightens its section");
  assertEqual(sectionFill(9, false), SECTION_FILLS[0], "an unknown section falls back");
  assertEqual(wallInk(false), "#000000", "light walls match the black card border");
  assertEqual(wallInk(true), "#ffffff", "dark walls match the white card border");
  assert(cellLineInk(false) !== wallInk(false), "cell rules are not the section wall");
  assert(cellLineInk(true) !== wallInk(true), "dark cell rules are not the section wall");

  const intro = {
    game: STAKE_YOUR_CLAIM,
    phase: "intro",
    round: 1,
    rounds: 4,
    cols: 8,
    rows: 12,
    cells,
    yourPick: null,
    scores: { a: 0, b: 0 },
  };
  const introView = stakeViewForPlayer(
    [
      { id: "a", name: "Ada", gameData: JSON.stringify({ ...intro, yourPick: 2 }) },
      { id: "b", name: "Bea", gameData: "" },
    ],
    ["a"],
    "b",
  );
  assertEqual(introView?.owned, false, "sit-out reads a contestant board");
  assertEqual(introView?.payload.yourPick, null, "sit-out does not inherit a claim");
  assertEqual(introView?.payload.sections, undefined, "intro hides section scores");
  assertEqual(introView?.payload.cells.length, 96, "spectator still has the grid");

  const block = new Array<number>(96).fill(1);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) block[row * 8 + col] = 0;
  }
  const soloMarker = visibleClaimMarkers({
    phase: "picking",
    cells: block,
    cols: 8,
    viewerId: "a",
    viewerSection: 0,
    playerOrder: ["a", "b", "c"],
  });
  assertEqual(soloMarker.length, 1, "picking shows only the local marker");
  assertEqual(soloMarker[0].playerId, "a", "the local marker is the claim");
  const revealedMarkers = visibleClaimMarkers({
    phase: "reveal",
    cells: block,
    cols: 8,
    viewerId: "a",
    viewerSection: 0,
    playerOrder: ["a", "b", "c"],
    picks: { a: 0, b: 0, c: 1 },
  });
  assertEqual(revealedMarkers.length, 3, "reveal shows every claim immediately");
  const selfMarker = revealedMarkers.find((marker) => marker.playerId === "a");
  assertEqual(selfMarker?.cellIndex, soloMarker[0].cellIndex, "the local marker does not jump");
  assertEqual(selfMarker?.dx, 0, "the local marker stays centered on its cell");
  assertEqual(selfMarker?.dy, 0, "the local marker keeps its vertical place");
  assertEqual(
    revealedMarkers.filter((marker) => marker.playerId !== "a").length,
    2,
    "other claims are visible at reveal start",
  );
  assertEqual(
    visibleClaimMarkers({
      phase: "intro",
      cells: block,
      cols: 8,
      viewerId: "a",
      viewerSection: 0,
      playerOrder: ["a"],
    }).length,
    0,
    "the next round clears markers",
  );
  const badge = revealBadgeCell(block, 8, 0, selfMarker?.cellIndex ?? null);
  assertEqual(block[badge?.index ?? -1], 0, "the badge sits on its section");
  assert(badge?.index !== selfMarker?.cellIndex, "the badge does not cover the local marker");
  const sharedBadge = revealBadgeCell(tight, 8, 0, tight.indexOf(0));
  assertEqual(tight[sharedBadge?.index ?? -1], 0, "a crowded section still badges its own cells");

  const revealRaw = JSON.stringify({
    ...intro,
    phase: "reveal",
    yourPick: 0,
    scores: { a: 5, b: 3, c: 1, d: 1 },
    sections: [
      { id: 2, cellCount: 40, rank: 1, points: 5 },
      { id: 0, cellCount: 24, rank: 2, points: 3 },
      { id: 3, cellCount: 18, rank: 3, points: 2 },
      { id: 1, cellCount: 14, rank: 4, points: 1 },
    ],
    picks: { a: 2, b: 0, c: 1, d: 1 },
    roundPoints: { a: 5, b: 3, c: 1, d: 1 },
  });
  const owned = stakeViewForPlayer(
    [{ id: "a", name: "Ada", gameData: revealRaw }],
    ["a", "b", "c", "d"],
    "a",
  );
  assertEqual(owned?.owned, true, "contestant owns their payload");
  assertEqual(owned?.payload.yourPick, 0, "contestant keeps yourPick");
  assertEqual(owned?.payload.sections?.[0].points, 5, "sections arrive rank 1 first");
  assertEqual(owned?.payload.picks?.d, 1, "reveal publishes every pick");
  assertEqual(parseStakePayload("{"), null, "broken JSON is ignored");
  assertEqual(parseStakePayload(JSON.stringify({ game: "Trivia" })), null, "other games are ignored");

  const revealedTeams = scoreChips({
    mode: "2v2",
    players: roster,
    selectedIds: ["a", "b", "c", "d"],
    scores: owned?.payload.scores ?? {},
    viewerId: "c",
  });
  assertEqual(revealedTeams[0].score, 8, "reveal team total includes the round");
  assertEqual(revealedTeams[1].score, 2, "reveal second team total");
  assertEqual(revealedTeams[1].isYou, true, "viewer is on the second team");

  assert(MINI_GAME_CATEGORIES.includes(STAKE_YOUR_CLAIM), "wheel pool includes Stake Your Claim");
  assertEqual(MINI_GAME_SCREEN[STAKE_YOUR_CLAIM], "StakeYourClaimUI", "registry screen");
  assertEqual(categoryAllowsMode(STAKE_YOUR_CLAIM, "1v1"), false, "1v1 is not a mode");
  assertEqual(categoryAllowsMode(STAKE_YOUR_CLAIM, "2v2"), true, "2v2 is legal");
  assertEqual(categoryAllowsMode(STAKE_YOUR_CLAIM, "BR"), true, "BR is legal");
  assertEqual(EXCLUDED_2V2_CATEGORIES.includes(STAKE_YOUR_CLAIM), false, "2v2 is not excluded");
  assert(wheelCategories(false).includes(STAKE_YOUR_CLAIM), "dev-client wheel includes it");
  assert(wheelCategories(true).includes(STAKE_YOUR_CLAIM), "Expo Go wheel includes it");
  assertEqual(wheelCategories(true).includes("Screen Painting"), false, "Expo Go still hides Screen Painting");
  for (const category of MINI_GAME_CATEGORIES) {
    assert(MINI_GAME_SCREEN[category].length > 0, `${category} has a screen`);
  }
  assertEqual(
    wheelCategories(false).filter((category) => category === STAKE_YOUR_CLAIM).length,
    1,
    "the wheel lists Stake Your Claim once",
  );

  const phones = [
    { width: 375, height: 667 },
    { width: 440, height: 956 },
  ];
  for (const phone of phones) {
    const box = claimBoardMaxBox(phone.width, phone.height);
    const fitted = fitClaimBoard(box.maxWidth, box.maxHeight);
    assert(fitted != null, `${phone.width}pt board fits`);
    if (!fitted) continue;
    const pixels = boardPixelSize(fitted);
    assert(pixels.width <= box.maxWidth, `${phone.width}pt width`);
    assert(pixels.height <= box.maxHeight, `${phone.width}pt height`);
    assert(pixels.height > pixels.width, `${phone.width}pt grid is portrait`);
    assertEqual(fitted.cols, GRID_COLS, `${phone.width}pt columns`);
    assertEqual(fitted.rows, GRID_ROWS, `${phone.width}pt rows`);
    assert(fitted.cellWidth - fitted.wall >= 8, `${phone.width}pt cells keep an interior`);
    assertEqual(fitted.cellWidth, fitted.cellHeight, `${phone.width}pt cells are square`);
  }
}

runStakeYourClaimTests();
