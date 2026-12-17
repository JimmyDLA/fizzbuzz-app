import {
  createScrabbleTiles,
  placeTile,
  rackSlots,
  returnTile,
  returnTilesToSlots,
  shuffleTiles,
  wordFromTiles,
  type ScrabbleTile,
} from "./scrabbleTiles";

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

function ids(tiles: readonly ScrabbleTile[]): number[] {
  return tiles.map((tile) => tile.id);
}

function slotChars(tiles: readonly ScrabbleTile[]): (string | null)[] {
  return rackSlots(tiles).map((slot) => slot?.char ?? null);
}

/** Fixed rack slots for the Scrabble tile row. Run via `npm test`. */
export function runScrabbleTileTests(): void {
  const letters = ["S", "C", "R", "A", "B", "B"];
  const rack = createScrabbleTiles(letters);
  assertDeepEqual(ids(rack), [0, 1, 2, 3, 4, 5], "ids follow the dealt order");
  assertDeepEqual(slotChars(rack), letters, "every dealt letter starts in its slot");
  assertEqual(rackSlots(rack).length, letters.length, "slot count matches the rack");

  // Use: the chosen tile leaves its slot empty. Neighbors do not move.
  const usedS = placeTile(rack, 0);
  assertDeepEqual(ids(usedS), ids(rack), "using a tile keeps rack order");
  assertEqual(usedS[0].placedIndex, 0, "first tile fills word slot 0");
  assertDeepEqual(
    slotChars(usedS),
    [null, "C", "R", "A", "B", "B"],
    "used slot stays empty in place",
  );
  assertEqual(wordFromTiles(usedS), "S", "word is the placed letter");

  const usedSR = placeTile(usedS, 2);
  assertDeepEqual(ids(usedSR), ids(rack), "a second use still keeps rack order");
  assertEqual(usedSR[2].placedIndex, 1, "next letter fills the next open word slot");
  assertDeepEqual(
    slotChars(usedSR),
    [null, "C", null, "A", "B", "B"],
    "both used slots stay put",
  );
  assertEqual(wordFromTiles(usedSR), "SR", "word follows word slots, not rack order");
  assertEqual(placeTile(usedS, 0), usedS, "tapping a placed tile does nothing");

  // Remove: the tile returns to its original slot, not the end of the rack.
  const removedS = returnTile(usedSR, 0);
  assertDeepEqual(ids(removedS), ids(rack), "removing a tile does not reorder");
  assertEqual(removedS[0].placedIndex, null, "returned tile is back on the rack");
  assertEqual(removedS[2].placedIndex, 1, "the other placed tile stays in the word");
  assertDeepEqual(
    slotChars(removedS),
    ["S", "C", null, "A", "B", "B"],
    "returned tile is in its original slot",
  );
  assertEqual(wordFromTiles(removedS), "R", "removing a word slot drops that letter");
  assertEqual(returnTile(removedS, 0), removedS, "an empty word slot does nothing");

  // Clear and submit share the restore. Both put every tile on its own slot.
  const cleared = returnTilesToSlots(usedSR);
  assertDeepEqual(ids(cleared), ids(rack), "clear keeps the current layout");
  assertDeepEqual(slotChars(cleared), letters, "clear fills every original slot");
  assertEqual(wordFromTiles(cleared), "", "clear empties the word");
  assertEqual(returnTilesToSlots(cleared), cleared, "clearing an empty rack is a no-op");

  const submitted = returnTilesToSlots(usedSR);
  assertDeepEqual(ids(submitted), ids(rack), "submit keeps the current layout");
  assertDeepEqual(slotChars(submitted), letters, "submit returns every tile to its slot");
  assertEqual(wordFromTiles(submitted), "", "submit empties the word");

  // Shuffle is the only reorder. Afterwards, use / remove / clear / submit
  // follow the new layout.
  const shuffled = shuffleTiles(usedSR, () => 0);
  assertDeepEqual(ids(shuffled), [1, 2, 3, 4, 5, 0], "shuffle applies the new order");
  assertDeepEqual(
    shuffled.map((tile) => tile.placedIndex),
    [null, 1, null, null, null, 0],
    "placed tiles stay in the word and keep their word slots",
  );
  assertDeepEqual(
    slotChars(shuffled),
    ["C", null, "A", "B", "B", null],
    "placeholders move with the tiles that own them",
  );

  const usedAfterShuffle = placeTile(shuffled, 1);
  assertDeepEqual(ids(usedAfterShuffle), ids(shuffled), "use after shuffle does not reorder");
  assertEqual(usedAfterShuffle[0].placedIndex, 2, "new letter takes the next open word slot");
  assertDeepEqual(
    slotChars(usedAfterShuffle),
    [null, null, "A", "B", "B", null],
    "the newly used tile leaves its shuffled slot",
  );

  const removedAfterShuffle = returnTile(usedAfterShuffle, 0);
  assertDeepEqual(
    ids(removedAfterShuffle),
    ids(shuffled),
    "remove after shuffle does not append",
  );
  assertDeepEqual(
    slotChars(removedAfterShuffle),
    [null, null, "A", "B", "B", "S"],
    "removed tile returns to its shuffled slot",
  );

  const clearedAfterShuffle = returnTilesToSlots(usedAfterShuffle);
  assertDeepEqual(
    ids(clearedAfterShuffle),
    ids(shuffled),
    "clear after shuffle keeps the shuffled layout",
  );
  assertDeepEqual(
    slotChars(clearedAfterShuffle),
    ["C", "R", "A", "B", "B", "S"],
    "clear restores tiles onto the shuffled slots",
  );

  const submittedAfterShuffle = returnTilesToSlots(shuffled);
  assertDeepEqual(
    slotChars(submittedAfterShuffle),
    ["C", "R", "A", "B", "B", "S"],
    "submit restores tiles onto the shuffled slots",
  );

  const unmoved = shuffleTiles(rack, () => 0.999);
  assertDeepEqual(ids(unmoved), ids(rack), "a no-swap shuffle keeps the layout");

  // Duplicate letters are tracked by id. Using one A must not consume the other.
  const duplicates = createScrabbleTiles(["A", "A", "T"]);
  const usedFirstA = placeTile(duplicates, 0);
  assertEqual(usedFirstA[0].id, 0, "first A keeps id 0");
  assertEqual(usedFirstA[0].placedIndex, 0, "first A is placed");
  assertEqual(usedFirstA[1].placedIndex, null, "second A is still on the rack");
  assertDeepEqual(
    rackSlots(usedFirstA),
    [null, { id: 1, char: "A" }, { id: 2, char: "T" }],
    "the remaining A is the tile in slot 1",
  );

  const usedSecondA = placeTile(duplicates, 1);
  assertEqual(usedSecondA[0].placedIndex, null, "placing the second A leaves the first");
  assertEqual(usedSecondA[1].placedIndex, 0, "second A takes word slot 0");
  assertDeepEqual(
    rackSlots(usedSecondA),
    [{ id: 0, char: "A" }, null, { id: 2, char: "T" }],
    "the first A stays in slot 0",
  );

  const bothAs = placeTile(usedFirstA, 1);
  const returnedFirstA = returnTile(bothAs, 0);
  assertEqual(returnedFirstA[0].placedIndex, null, "the first A is the one returned");
  assertEqual(returnedFirstA[1].placedIndex, 1, "the second A stays in the word");
  assertDeepEqual(
    rackSlots(returnedFirstA),
    [{ id: 0, char: "A" }, null, { id: 2, char: "T" }],
    "the returned A occupies its own slot",
  );

  const full = ["A", "B", "C", "D", "E", "F"].reduce(
    (tiles, _char, index) => placeTile(tiles, index),
    createScrabbleTiles(["A", "B", "C", "D", "E", "F"]),
  );
  assertEqual(wordFromTiles(full), "ABCDE", "only five letters fit in the word");
  assertEqual(full[5].placedIndex, null, "the sixth tile stays on the rack");
  assertEqual(placeTile(full, 5), full, "a full word does not take another tile");
}

runScrabbleTileTests();
