/**
 * Stake Your Claim board math.
 *
 * The server owns an 8×12 grid (96 cells, row-major, row 0 at the top).
 * Section ids are 0..3 and are not ordered by size. A thick black wall sits
 * on every edge between orthogonally adjacent cells with different ids, and
 * the outer border is the same thickness. Taps inside a wall, including that
 * border, claim nothing. A tap anywhere else in a section sends that id.
 *
 * Picks stay local until reveal. Scores on the top bar are each player's
 * total in 1v1 and Battle Royale, and each team's sum in 2v2
 * (`selectedPlayers` 0+1 vs 2+3).
 */

import { STAKE_YOUR_CLAIM } from "./miniGameCatalog";

export { STAKE_YOUR_CLAIM };

export const GRID_COLS = 8;
export const GRID_ROWS = 12;
export const SECTION_COUNT = 4;
export const ROUND_COUNT = 4;
export const PICK_SECONDS = 10;
/** Cue shown at the start of every pick phase. */
export const PICK_STAKE_LABEL = "Pick a Stake";
/** Fully opaque beat before the fade. */
export const PICK_STAKE_HOLD_MS = 650;
/** Fade length. Hold plus fade stays under 2 seconds. */
export const PICK_STAKE_FADE_MS = 850;
export const PICK_STAKE_TOTAL_MS = PICK_STAKE_HOLD_MS + PICK_STAKE_FADE_MS;
/** Reduce Motion holds the cue still, then hides it with no fade. */
export const PICK_STAKE_REDUCE_HOLD_MS = 900;

export interface PickStakeCue {
  text: typeof PICK_STAKE_LABEL;
  opacity: number;
  pointerEvents: "none";
  visible: boolean;
}

/**
 * "Pick a Stake" at the start of picking. A phase change hides it immediately.
 * `pickStakeCueKey` changes every round so the clock starts over.
 */
export function pickStakeCue(input: {
  phase: string;
  elapsedMs: number;
  reduceMotion: boolean;
}): PickStakeCue {
  const cue: PickStakeCue = {
    text: PICK_STAKE_LABEL,
    opacity: 0,
    pointerEvents: "none",
    visible: false,
  };
  if (input.phase !== "picking") return cue;
  const elapsed = Math.max(0, input.elapsedMs);
  if (input.reduceMotion) {
    const visible = elapsed < PICK_STAKE_REDUCE_HOLD_MS;
    return { ...cue, opacity: visible ? 1 : 0, visible };
  }
  if (elapsed >= PICK_STAKE_TOTAL_MS) return cue;
  if (elapsed <= PICK_STAKE_HOLD_MS) return { ...cue, opacity: 1, visible: true };
  const fade = (elapsed - PICK_STAKE_HOLD_MS) / PICK_STAKE_FADE_MS;
  return { ...cue, opacity: 1 - fade, visible: true };
}

export function pickStakeCueKey(phase: string, round: number): string | null {
  return phase === "picking" ? `picking:${round}` : null;
}
/**
 * Server reveal window. Grid lines, the cell count, rank badges, and claim
 * markers are spaced across it so the last beat still has time to be read.
 */
export const REVEAL_WINDOW_MS = 5000;
/** Territories sit as solid color, then the square grid draws in. */
export const REVEAL_GRID_AT_MS = 400;
/** Count-up starts after the squares are visible. */
export const REVEAL_TALLY_START_MS = 900;
/** Count finishes with room for the badges. */
export const REVEAL_TALLY_END_MS = 2800;
/** `#1 +5` … `#4 +1` after the count has settled. The cell count stays with them. */
export const REVEAL_LABELS_AT_MS = 3100;

/**
 * Section fills from the same bright set as Simon Says and Trivia
 * (rose, cyan, yellow, emerald). Claimed territory uses the lighter step.
 * Walls stay black in light mode and white in dark mode, matching card borders.
 */
export const SECTION_FILLS = [
  "#fb7185",
  "#22d3ee",
  "#facc15",
  "#34d399",
] as const;
export const SECTION_CLAIM_FILLS = [
  "#fecdd3",
  "#cffafe",
  "#fef9c3",
  "#d1fae5",
] as const;

export const MARKER_COLORS = [
  "#f43f5e",
  "#0ea5e9",
  "#f59e0b",
  "#22c55e",
  "#a855f7",
  "#14b8a6",
  "#f97316",
  "#6366f1",
  "#ec4899",
  "#84cc16",
  "#eab308",
  "#06b6d4",
] as const;

/** Shared-cell markers stay this far apart, in fractions of a cell. */
export const SHARED_MARKER_SEPARATION = 0.48;

export interface BoardMetrics {
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  /** Section walls and the outer border, in points. */
  wall: number;
}

export interface CellFace {
  index: number;
  col: number;
  row: number;
  sectionId: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MarkerPlacement {
  playerId: string;
  sectionId: number;
  cellIndex: number;
  col: number;
  row: number;
  /** Offset from the cell center, as a fraction of the cell size. */
  dx: number;
  dy: number;
}

export interface StakeSection {
  id: number;
  cellCount: number;
  rank: number;
  points: number;
}

export type StakePhase = "intro" | "picking" | "reveal" | "gameover";

export interface StakePayload {
  game: typeof STAKE_YOUR_CLAIM;
  phase: StakePhase;
  round: number;
  rounds: number;
  cols: number;
  rows: number;
  cells: number[];
  yourPick: number | null;
  scores: Record<string, number>;
  sections?: StakeSection[];
  picks?: Record<string, number | null>;
  roundPoints?: Record<string, number>;
}

export interface ScoreChip {
  key: string;
  label: string;
  short: string;
  score: number;
  isYou: boolean;
  color: string;
  playerIds: string[];
}

export interface RevealFrame {
  showGridLines: boolean;
  /** The counting badge is up, including while the number is still 0. */
  showTally: boolean;
  /** 0 before the count-up, 1 when every cell has been counted. */
  tally: number;
  showLabels: boolean;
  /** Every claim marker, including your own, for the whole reveal. */
  showMarkers: boolean;
}

const REVEAL_DONE: RevealFrame = {
  showGridLines: true,
  showTally: true,
  tally: 1,
  showLabels: true,
  showMarkers: true,
};

export interface ClaimPlayer {
  id: string;
  name: string;
  gameData?: string;
  gameScore?: number;
}

const SLOT_OFFSETS: { dx: number; dy: number }[][] = [
  [],
  [{ dx: 0, dy: 0 }],
  [
    { dx: -0.24, dy: 0 },
    { dx: 0.24, dy: 0 },
  ],
  [
    { dx: 0, dy: -0.22 },
    { dx: -0.22, dy: 0.16 },
    { dx: 0.22, dy: 0.16 },
  ],
  [
    { dx: -0.2, dy: -0.2 },
    { dx: 0.2, dy: -0.2 },
    { dx: -0.2, dy: 0.2 },
    { dx: 0.2, dy: 0.2 },
  ],
];

interface OwnedCell {
  index: number;
  col: number;
  row: number;
}

export function wallForCell(cell: number): number {
  const preferred = Math.max(4, Math.round(cell * 0.16));
  const maxWall = Math.max(1, cell - Math.min(8, Math.max(1, cell - 1)));
  return Math.min(preferred, maxWall);
}

export function boardPixelSize(metrics: BoardMetrics): {
  width: number;
  height: number;
} {
  return {
    width: metrics.wall * 2 + metrics.cols * metrics.cellWidth,
    height: metrics.wall * 2 + metrics.rows * metrics.cellHeight,
  };
}

/**
 * Square cells that fit a portrait 8×12 board, including the outer wall,
 * inside the box the game screen leaves at this phone size.
 */
export function claimBoardMaxBox(
  screenWidth: number,
  screenHeight: number,
): { maxWidth: number; maxHeight: number } {
  const side = 10;
  const scoreBlock = screenWidth < 400 ? 132 : 112;
  const gameChrome = 148;
  return {
    maxWidth: Math.max(0, screenWidth - side * 2),
    maxHeight: Math.max(0, screenHeight - gameChrome - scoreBlock),
  };
}

export function fitClaimBoard(
  maxWidth: number,
  maxHeight: number,
  cols = GRID_COLS,
  rows = GRID_ROWS,
): BoardMetrics | null {
  if (!(maxWidth >= 8) || !(maxHeight >= 8) || cols < 1 || rows < 1)
    return null;
  const maxCell = Math.floor(Math.min(maxWidth / cols, maxHeight / rows));
  for (let cell = maxCell; cell >= 1; cell--) {
    const wall = wallForCell(cell);
    const width = wall * 2 + cols * cell;
    const height = wall * 2 + rows * cell;
    if (width <= maxWidth && height <= maxHeight) {
      return { cols, rows, cellWidth: cell, cellHeight: cell, wall };
    }
  }
  return null;
}

function ownedCells(
  cells: readonly number[],
  cols: number,
  sectionId: number,
): OwnedCell[] {
  const owned: OwnedCell[] = [];
  for (let index = 0; index < cells.length; index++) {
    if (cells[index] !== sectionId) continue;
    owned.push({
      index,
      col: index % cols,
      row: Math.floor(index / cols),
    });
  }
  return owned;
}

/** Gray rect for each cell. Internal walls are the black gaps between rects. */
export function cellFaces(
  cells: readonly number[],
  metrics: BoardMetrics,
): CellFace[] {
  const { cols, rows, cellWidth, cellHeight, wall } = metrics;
  const half = wall / 2;
  const faces: CellFace[] = [];
  const count = Math.min(cells.length, cols * rows);
  for (let index = 0; index < count; index++) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    if (row >= rows) break;
    const sectionId = cells[index];
    let x = wall + col * cellWidth;
    let y = wall + row * cellHeight;
    let width = cellWidth;
    let height = cellHeight;
    if (col > 0 && cells[index - 1] !== sectionId) {
      x += half;
      width -= half;
    }
    if (col + 1 < cols && cells[index + 1] !== sectionId) width -= half;
    if (row > 0 && cells[index - cols] !== sectionId) {
      y += half;
      height -= half;
    }
    if (row + 1 < rows && cells[index + cols] !== sectionId) height -= half;
    faces.push({ index, col, row, sectionId, x, y, width, height });
  }
  return faces;
}

/**
 * Section under a board-local point, or null when the point is on a wall,
 * on the outer border, or outside the board. Wall thickness matches `cellFaces`.
 */
export function sectionAtPoint(
  cells: readonly number[],
  metrics: BoardMetrics,
  x: number,
  y: number,
): number | null {
  const { cols, rows, cellWidth, cellHeight, wall } = metrics;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (cellWidth <= 0 || cellHeight <= 0 || cols <= 0 || rows <= 0) return null;
  if (x < wall || y < wall) return null;
  const localX = x - wall;
  const localY = y - wall;
  if (localX >= cols * cellWidth || localY >= rows * cellHeight) return null;
  const col = Math.floor(localX / cellWidth);
  const row = Math.floor(localY / cellHeight);
  if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
  const index = row * cols + col;
  const sectionId = cells[index];
  if (typeof sectionId !== "number" || !Number.isInteger(sectionId))
    return null;
  const lx = localX - col * cellWidth;
  const ly = localY - row * cellHeight;
  const half = wall / 2;
  if (col > 0 && cells[index - 1] !== sectionId && lx < half) return null;
  if (
    col + 1 < cols &&
    cells[index + 1] !== sectionId &&
    lx >= cellWidth - half
  )
    return null;
  if (row > 0 && cells[index - cols] !== sectionId && ly < half) return null;
  if (
    row + 1 < rows &&
    cells[index + cols] !== sectionId &&
    ly >= cellHeight - half
  ) {
    return null;
  }
  return sectionId;
}

export function pickMessage(
  sectionId: number | null,
): { action: "pick"; sectionId: number } | null {
  if (sectionId === null || !Number.isInteger(sectionId)) return null;
  if (sectionId < 0 || sectionId >= SECTION_COUNT) return null;
  return { action: "pick", sectionId };
}

export function canClaimSection(input: {
  phase: string;
  yourPick: number | null;
  lockedSection: number | null;
  viewerSelected: boolean;
  viewerConnected: boolean;
  blockedRound: number | null;
  round: number;
}): boolean {
  if (!input.viewerSelected || !input.viewerConnected) return false;
  if (input.phase !== "picking") return false;
  if (input.blockedRound === input.round) return false;
  if (input.yourPick !== null) return false;
  if (input.lockedSection !== null) return false;
  return true;
}

/**
 * Keep an optimistic lock until the server echoes it, and through reveal, so
 * the local marker does not drop when the phase changes. A confirmed pick that
 * comes back as null was forfeited. Intro starts the next round and clears it.
 */
export function claimLockAfterPayload(
  lock: { round: number; sectionId: number } | null,
  payload: { phase: string; round: number; yourPick: number | null },
  previousYourPick: number | null | undefined,
): { round: number; sectionId: number } | null {
  const holdsClaim =
    payload.phase === "picking" ||
    payload.phase === "reveal" ||
    payload.phase === "gameover";
  if (!holdsClaim) return null;
  if (
    typeof payload.yourPick === "number" &&
    Number.isInteger(payload.yourPick)
  ) {
    return { round: payload.round, sectionId: payload.yourPick };
  }
  if (typeof previousYourPick === "number") return null;
  if (lock && lock.round === payload.round) return lock;
  return null;
}

/** Rejoin during intro or picking cannot claim again until the next round. */
export function claimBlockedAfterReconnect(input: {
  wasConnected: boolean;
  connected: boolean;
  phase: string;
  yourPick: number | null;
  round: number;
}): number | null {
  if (input.wasConnected || !input.connected) return null;
  if (input.phase !== "intro" && input.phase !== "picking") return null;
  if (input.yourPick !== null) return null;
  return input.round;
}

function spreadIndexes(count: number, total: number): number[] {
  if (count <= 0 || total <= 0) return [];
  const used = new Set<number>();
  const picked: number[] = [];
  const limit = Math.min(count, total);
  for (let k = 0; k < limit; k++) {
    let pos =
      limit === 1
        ? Math.floor((total - 1) / 2)
        : Math.round((k * (total - 1)) / (limit - 1));
    if (used.has(pos)) {
      for (let distance = 1; distance < total; distance++) {
        if (pos + distance < total && !used.has(pos + distance)) {
          pos = pos + distance;
          break;
        }
        if (pos - distance >= 0 && !used.has(pos - distance)) {
          pos = pos - distance;
          break;
        }
      }
    }
    if (used.has(pos)) break;
    used.add(pos);
    picked.push(pos);
  }
  return picked;
}

function targetPoints(count: number): { x: number; y: number }[] {
  if (count <= 1) return [{ x: 0.5, y: 0.5 }];
  const gridCols = Math.ceil(Math.sqrt(count));
  const gridRows = Math.ceil(count / gridCols);
  const points: { x: number; y: number }[] = [];
  for (let k = 0; k < count; k++) {
    const gy = Math.floor(k / gridCols);
    const gx = k % gridCols;
    const rowCount = gy === gridRows - 1 ? count - gy * gridCols : gridCols;
    const gxCentered = gx + (gridCols - rowCount) / 2;
    points.push({
      x: (gxCentered + 0.5) / gridCols,
      y: (gy + 0.5) / gridRows,
    });
  }
  return points;
}

function nearestUnused(
  owned: readonly OwnedCell[],
  used: ReadonlySet<number>,
  goalCol: number,
  goalRow: number,
): number {
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < owned.length; i++) {
    if (used.has(i)) continue;
    const dCol = owned[i].col - goalCol;
    const dRow = owned[i].row - goalRow;
    const distance = dCol * dCol + dRow * dRow;
    if (
      distance < bestDistance ||
      (distance === bestDistance && (best === -1 || i < best))
    ) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

export function layoutClaimMarkers(
  cells: readonly number[],
  cols: number,
  sectionId: number,
  playerIds: readonly string[],
  pinnedPlayerId?: string,
): MarkerPlacement[] {
  if (cols <= 0 || playerIds.length === 0) return [];
  const owned = ownedCells(cells, cols, sectionId);
  if (owned.length === 0) return [];

  let minCol = owned[0].col;
  let maxCol = owned[0].col;
  let minRow = owned[0].row;
  let maxRow = owned[0].row;
  for (let i = 1; i < owned.length; i++) {
    minCol = Math.min(minCol, owned[i].col);
    maxCol = Math.max(maxCol, owned[i].col);
    minRow = Math.min(minRow, owned[i].row);
    maxRow = Math.max(maxRow, owned[i].row);
  }
  const spanCol = Math.max(1, maxCol - minCol);
  const spanRow = Math.max(1, maxRow - minRow);

  const pin =
    pinnedPlayerId && playerIds.includes(pinnedPlayerId)
      ? pinnedPlayerId
      : undefined;
  const orderedIds = pin
    ? [pin, ...playerIds.filter((id) => id !== pin)]
    : playerIds.slice();
  const uniqueCount = Math.min(orderedIds.length, owned.length);
  const points = targetPoints(Math.max(1, uniqueCount - (pin ? 1 : 0)));
  const used = new Set<number>();
  const assigned: { playerId: string; cellListIndex: number; slot: number }[] =
    [];

  if (pin) {
    let avgCol = 0;
    let avgRow = 0;
    for (const cell of owned) {
      avgCol += cell.col;
      avgRow += cell.row;
    }
    avgCol /= owned.length;
    avgRow /= owned.length;
    const centroid = nearestUnused(owned, used, avgCol, avgRow);
    if (centroid >= 0) {
      used.add(centroid);
      assigned.push({ playerId: pin, cellListIndex: centroid, slot: 0 });
    }
  }

  const wave = uniqueCount - assigned.length;
  for (let k = 0; k < wave; k++) {
    const point = points[Math.min(k, points.length - 1)];
    const cellListIndex = nearestUnused(
      owned,
      used,
      minCol + point.x * spanCol,
      minRow + point.y * spanRow,
    );
    if (cellListIndex < 0) break;
    used.add(cellListIndex);
    assigned.push({
      playerId: orderedIds[assigned.length],
      cellListIndex,
      slot: 0,
    });
  }

  if (orderedIds.length > assigned.length) {
    const extras = spreadIndexes(
      orderedIds.length - assigned.length,
      owned.length,
    );
    for (
      let extra = 0;
      extra < extras.length && assigned.length < orderedIds.length;
      extra++
    ) {
      const cellListIndex = extras[extra];
      let slot = 0;
      for (let i = 0; i < assigned.length; i++) {
        if (assigned[i].cellListIndex === cellListIndex) slot++;
      }
      assigned.push({
        playerId: orderedIds[assigned.length],
        cellListIndex,
        slot,
      });
    }
  }

  const shareByCell = new Map<number, number>();
  for (const item of assigned) {
    shareByCell.set(
      item.cellListIndex,
      (shareByCell.get(item.cellListIndex) ?? 0) + 1,
    );
  }

  return assigned.map((item) => {
    const share = shareByCell.get(item.cellListIndex) ?? 1;
    const offsets =
      SLOT_OFFSETS[Math.min(share, SLOT_OFFSETS.length - 1)] ?? SLOT_OFFSETS[1];
    const offset =
      item.playerId === pinnedPlayerId
        ? { dx: 0, dy: 0 }
        : (offsets[item.slot] ?? { dx: 0, dy: 0 });
    const cell = owned[item.cellListIndex];
    return {
      playerId: item.playerId,
      sectionId,
      cellIndex: cell.index,
      col: cell.col,
      row: cell.row,
      dx: offset.dx,
      dy: offset.dy,
    };
  });
}

export function layoutAllClaimMarkers(
  cells: readonly number[],
  cols: number,
  picks: Record<string, number | null>,
  playerOrder: readonly string[],
  pinnedPlayerId?: string,
): MarkerPlacement[] {
  const bySection = new Map<number, string[]>();
  const seen = new Set<string>();
  const ordered = [
    ...playerOrder,
    ...Object.keys(picks).filter((id) => !playerOrder.includes(id)),
  ];
  for (const playerId of ordered) {
    if (seen.has(playerId)) continue;
    seen.add(playerId);
    const sectionId = picks[playerId];
    if (typeof sectionId !== "number" || !Number.isInteger(sectionId)) continue;
    const group = bySection.get(sectionId);
    if (group) group.push(playerId);
    else bySection.set(sectionId, [playerId]);
  }
  const placements: MarkerPlacement[] = [];
  for (const [sectionId, playerIds] of bySection) {
    const pin =
      pinnedPlayerId && playerIds.includes(pinnedPlayerId)
        ? pinnedPlayerId
        : undefined;
    placements.push(
      ...layoutClaimMarkers(cells, cols, sectionId, playerIds, pin),
    );
  }
  return placements;
}

/**
 * Who is on the board. The local claim stays from the tap through reveal.
 * Everyone else's claim appears with the reveal payload and stays until intro.
 */
export function visibleClaimMarkers(input: {
  phase: string;
  cells: readonly number[];
  cols: number;
  picks?: Record<string, number | null>;
  viewerId: string | null;
  viewerSection: number | null;
  playerOrder: readonly string[];
}): MarkerPlacement[] {
  if (input.phase === "picking") {
    if (!input.viewerId || input.viewerSection === null) return [];
    return layoutClaimMarkers(
      input.cells,
      input.cols,
      input.viewerSection,
      [input.viewerId],
      input.viewerId,
    );
  }
  if (input.phase !== "reveal" && input.phase !== "gameover") return [];
  const picks: Record<string, number | null> = { ...(input.picks ?? {}) };
  if (
    input.viewerId &&
    input.viewerSection !== null &&
    typeof picks[input.viewerId] !== "number"
  ) {
    picks[input.viewerId] = input.viewerSection;
  }
  return layoutAllClaimMarkers(
    input.cells,
    input.cols,
    picks,
    input.playerOrder,
    input.viewerId ?? undefined,
  );
}

/** Top-left cell of a section, skipping the local marker when another cell exists. */
export function revealBadgeCell(
  cells: readonly number[],
  cols: number,
  sectionId: number,
  avoidCellIndex: number | null,
): OwnedCell | null {
  const owned = ownedCells(cells, cols, sectionId);
  if (owned.length === 0) return null;
  const open =
    avoidCellIndex === null
      ? owned
      : owned.filter((cell) => cell.index !== avoidCellIndex);
  const pool = open.length > 0 ? open : owned;
  let best = pool[0];
  for (let i = 1; i < pool.length; i++) {
    const cell = pool[i];
    if (cell.row < best.row || (cell.row === best.row && cell.col < best.col))
      best = cell;
  }
  return best;
}

/** Counting shows the running total. Labels add rank and points without removing it. */
export function revealBadgeCopy(input: {
  cellCount: number;
  tally: number;
  showLabels: boolean;
  rank: number;
  points: number;
}): { count: string; detail: string | null } {
  const shown = input.showLabels
    ? input.cellCount
    : Math.max(0, Math.round(input.cellCount * input.tally));
  return {
    count: String(shown),
    detail: input.showLabels
      ? `${sectionRankLabel(input.rank)} ${sectionPointsLabel(input.points)}`
      : null,
  };
}

export function markerInitials(names: readonly string[]): string[] {
  const firsts = names.map((name) => {
    const trimmed = name.trim();
    return (trimmed[0] || "?").toUpperCase();
  });
  const counts = new Map<string, number>();
  for (const letter of firsts)
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return names.map((name, index) => {
    const letter = firsts[index];
    if ((counts.get(letter) ?? 0) < 2) return letter;
    const two = name.trim().slice(0, 2).toUpperCase();
    return two || letter;
  });
}

export function playerColor(index: number): string {
  return MARKER_COLORS[index % MARKER_COLORS.length];
}

function scoreOf(
  id: string,
  scores: Record<string, number>,
  players: readonly ClaimPlayer[],
): number {
  if (
    Object.prototype.hasOwnProperty.call(scores, id) &&
    typeof scores[id] === "number"
  ) {
    return scores[id];
  }
  const player = players.find((entry) => entry.id === id);
  return typeof player?.gameScore === "number" ? player.gameScore : 0;
}

/**
 * Top-bar chips. 2v2 with four contestants is two team totals.
 * Every other mode is one chip per contestant, including a 12-player BR.
 */
export function scoreChips(input: {
  mode: string;
  players: readonly ClaimPlayer[];
  selectedIds: readonly string[];
  scores: Record<string, number>;
  viewerId: string | null;
}): ScoreChip[] {
  const selected = input.selectedIds.filter((id) =>
    input.players.some((player) => player.id === id),
  );
  if (input.mode === "2v2" && selected.length === 4) {
    const teams = [
      [selected[0], selected[1]],
      [selected[2], selected[3]],
    ];
    const colors = ["#22d3ee", "#fbbf24"];
    return teams.map((ids, index) => {
      const members = ids.map(
        (id) => input.players.find((player) => player.id === id) as ClaimPlayer,
      );
      const score = ids.reduce(
        (sum, id) => sum + scoreOf(id, input.scores, input.players),
        0,
      );
      return {
        key: `team-${index}`,
        label: members.map((member) => member.name).join(" & "),
        short: markerInitials(members.map((member) => member.name)).join(""),
        score,
        isYou: input.viewerId != null && ids.includes(input.viewerId),
        color: colors[index],
        playerIds: ids,
      };
    });
  }

  const names = selected.map(
    (id) => input.players.find((player) => player.id === id)?.name ?? "",
  );
  const shorts = markerInitials(names);
  return selected.map((id, index) => {
    const player = input.players.find(
      (entry) => entry.id === id,
    ) as ClaimPlayer;
    return {
      key: id,
      label: player.name,
      short: shorts[index],
      score: scoreOf(id, input.scores, input.players),
      isYou: id === input.viewerId,
      color: playerColor(index),
      playerIds: [id],
    };
  });
}

export function sectionFill(sectionId: number, claimed: boolean): string {
  const palette = claimed ? SECTION_CLAIM_FILLS : SECTION_FILLS;
  const index = sectionId >= 0 && sectionId < palette.length ? sectionId : 0;
  return palette[index];
}

/** Card-border ink. Walls and the outer border use this so they stay readable. */
export function wallInk(isDark: boolean): string {
  return isDark ? "#ffffff" : "#000000";
}

/** Thin cell rules. Lighter than the section walls so the territories stay obvious. */
export function cellLineInk(isDark: boolean): string {
  return isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.4)";
}

export function sectionPointsLabel(points: number): string {
  return `+${points}`;
}

export function sectionRankLabel(rank: number): string {
  return `#${rank}`;
}

export function revealFrame(
  elapsedMs: number,
  reduceMotion: boolean,
): RevealFrame {
  if (reduceMotion) return REVEAL_DONE;
  const elapsed = Math.max(0, elapsedMs);
  const linear =
    elapsed <= REVEAL_TALLY_START_MS
      ? 0
      : elapsed >= REVEAL_TALLY_END_MS
        ? 1
        : (elapsed - REVEAL_TALLY_START_MS) /
          (REVEAL_TALLY_END_MS - REVEAL_TALLY_START_MS);
  const tally = 1 - (1 - linear) * (1 - linear);
  return {
    showGridLines: elapsed >= REVEAL_GRID_AT_MS,
    showTally: elapsed >= REVEAL_TALLY_START_MS,
    tally,
    showLabels: elapsed >= REVEAL_LABELS_AT_MS,
    showMarkers: true,
  };
}

export function sectionAnchor(
  cells: readonly number[],
  cols: number,
  sectionId: number,
): OwnedCell | null {
  const owned = ownedCells(cells, cols, sectionId);
  if (owned.length === 0) return null;
  let avgCol = 0;
  let avgRow = 0;
  for (const cell of owned) {
    avgCol += cell.col;
    avgRow += cell.row;
  }
  avgCol /= owned.length;
  avgRow /= owned.length;
  let best = owned[0];
  let bestDistance = Infinity;
  for (const cell of owned) {
    const distance = (cell.col - avgCol) ** 2 + (cell.row - avgRow) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = cell;
    }
  }
  return best;
}

function isSection(value: unknown): value is StakeSection {
  if (!value || typeof value !== "object") return false;
  const section = value as Record<string, unknown>;
  return (
    typeof section.id === "number" &&
    Number.isInteger(section.id) &&
    typeof section.cellCount === "number" &&
    typeof section.rank === "number" &&
    typeof section.points === "number"
  );
}

const PHASES: readonly StakePhase[] = [
  "intro",
  "picking",
  "reveal",
  "gameover",
];

export function parseStakePayload(raw: unknown): StakePayload | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (record.game !== STAKE_YOUR_CLAIM) return null;
  if (
    typeof record.phase !== "string" ||
    !PHASES.includes(record.phase as StakePhase)
  )
    return null;
  const phase = record.phase as StakePhase;
  const cols = record.cols;
  const rows = record.rows;
  if (
    typeof cols !== "number" ||
    typeof rows !== "number" ||
    cols <= 0 ||
    rows <= 0
  )
    return null;
  if (!Number.isInteger(cols) || !Number.isInteger(rows)) return null;
  if (!Array.isArray(record.cells) || record.cells.length !== cols * rows)
    return null;
  const cells: number[] = [];
  for (const value of record.cells) {
    if (typeof value !== "number" || !Number.isInteger(value)) return null;
    cells.push(value);
  }
  const yourPick =
    typeof record.yourPick === "number" && Number.isInteger(record.yourPick)
      ? record.yourPick
      : null;
  const scores: Record<string, number> = {};
  if (record.scores && typeof record.scores === "object") {
    for (const [key, value] of Object.entries(
      record.scores as Record<string, unknown>,
    )) {
      scores[key] = typeof value === "number" ? value : 0;
    }
  }
  const payload: StakePayload = {
    game: STAKE_YOUR_CLAIM,
    phase,
    round: typeof record.round === "number" ? record.round : 1,
    rounds: typeof record.rounds === "number" ? record.rounds : ROUND_COUNT,
    cols,
    rows,
    cells,
    yourPick,
    scores,
  };
  if (phase === "reveal" || phase === "gameover") {
    if (Array.isArray(record.sections)) {
      payload.sections = record.sections
        .filter(isSection)
        .map((section) => ({ ...section }))
        .sort((a, b) => a.rank - b.rank);
    }
    if (record.picks && typeof record.picks === "object") {
      const picks: Record<string, number | null> = {};
      for (const [key, value] of Object.entries(
        record.picks as Record<string, unknown>,
      )) {
        picks[key] =
          typeof value === "number" && Number.isInteger(value) ? value : null;
      }
      payload.picks = picks;
    }
    if (record.roundPoints && typeof record.roundPoints === "object") {
      const roundPoints: Record<string, number> = {};
      for (const [key, value] of Object.entries(
        record.roundPoints as Record<string, unknown>,
      )) {
        roundPoints[key] = typeof value === "number" ? value : 0;
      }
      payload.roundPoints = roundPoints;
    }
  }
  return payload;
}

/**
 * Selected players read their own payload. Everyone else reads a contestant's
 * board and does not inherit that contestant's `yourPick`.
 */
export function stakeViewForPlayer(
  players: readonly ClaimPlayer[],
  selectedIds: readonly string[],
  viewerId: string | null,
): { payload: StakePayload; owned: boolean } | null {
  const viewerSelected = viewerId != null && selectedIds.includes(viewerId);
  if (viewerSelected && viewerId) {
    const me = players.find((player) => player.id === viewerId);
    const payload = parseStakePayload(me?.gameData);
    return payload ? { payload, owned: true } : null;
  }
  for (const id of selectedIds) {
    const player = players.find((entry) => entry.id === id);
    const payload = parseStakePayload(player?.gameData);
    if (!payload) continue;
    return { payload: { ...payload, yourPick: null }, owned: false };
  }
  return null;
}
