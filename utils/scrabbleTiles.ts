export const SCRABBLE_WORD_SLOT_COUNT = 5;

export type ScrabbleTile = {
  id: number;
  char: string;
  placedIndex: number | null;
};

export type RackSlot = { id: number; char: string } | null;

/** Rack order is the array order. A placed tile still owns its index. */
export function createScrabbleTiles(letters: readonly string[]): ScrabbleTile[] {
  return letters.map((char, id) => ({
    id,
    char,
    placedIndex: null,
  }));
}

/**
 * Move one tile onto the first open word slot.
 * Identity is the tile id, so duplicate letters stay independent.
 * Rack order does not change.
 */
export function placeTile(tiles: ScrabbleTile[], tileId: number): ScrabbleTile[] {
  const index = tiles.findIndex((tile) => tile.id === tileId);
  if (index < 0) return tiles;

  const tile = tiles[index];
  if (tile.placedIndex !== null) return tiles;

  const used = new Set<number>();
  for (const candidate of tiles) {
    if (candidate.placedIndex !== null) used.add(candidate.placedIndex);
  }

  let firstEmpty = 0;
  while (used.has(firstEmpty) && firstEmpty < SCRABBLE_WORD_SLOT_COUNT) {
    firstEmpty += 1;
  }
  if (firstEmpty >= SCRABBLE_WORD_SLOT_COUNT) return tiles;

  const next = tiles.slice();
  next[index] = { ...tile, placedIndex: firstEmpty };
  return next;
}

/** Send the tile in a word slot back to the rack index it already occupies. */
export function returnTile(tiles: ScrabbleTile[], placedIndex: number): ScrabbleTile[] {
  const index = tiles.findIndex((tile) => tile.placedIndex === placedIndex);
  if (index < 0) return tiles;

  const next = tiles.slice();
  next[index] = { ...tiles[index], placedIndex: null };
  return next;
}

/** Clear and a finished submit both put every tile back on its current slot. */
export function returnTilesToSlots(tiles: ScrabbleTile[]): ScrabbleTile[] {
  if (tiles.every((tile) => tile.placedIndex === null)) return tiles;
  return tiles.map((tile) =>
    tile.placedIndex === null ? tile : { ...tile, placedIndex: null },
  );
}

/**
 * The only operation that changes rack order.
 * Each tile keeps its placedIndex, so a letter in the word stays in the word
 * and its empty rack slot moves with it. The returned order is the new layout.
 */
export function shuffleTiles(
  tiles: ScrabbleTile[],
  random: () => number = Math.random,
): ScrabbleTile[] {
  if (tiles.length < 2) return tiles;

  const next = tiles.map((tile) => ({ ...tile }));
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swapped = next[i];
    next[i] = next[j];
    next[j] = swapped;
  }
  return next;
}

/** What the rack renders: null is an empty placeholder of the same slot. */
export function rackSlots(tiles: readonly ScrabbleTile[]): RackSlot[] {
  return tiles.map((tile) =>
    tile.placedIndex === null ? { id: tile.id, char: tile.char } : null,
  );
}

/** Word letters follow word-slot order, not rack order. */
export function wordFromTiles(tiles: readonly ScrabbleTile[]): string {
  return tiles
    .filter((tile) => tile.placedIndex !== null)
    .sort((a, b) => a.placedIndex! - b.placedIndex!)
    .map((tile) => tile.char)
    .join("");
}
