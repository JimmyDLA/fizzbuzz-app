import {
  PRACTICE_HEADER_BUTTON_SIZE,
  PRACTICE_LIST_BORDER_WIDTH,
  PRACTICE_LIST_BOTTOM_GAP,
  PRACTICE_LIST_CLIP_INSET,
  PRACTICE_LIST_CONTENT_STYLE,
  PRACTICE_LIST_FACE_HEIGHT,
  PRACTICE_LIST_FONT_SIZE,
  PRACTICE_LIST_ITEM_GAP,
  PRACTICE_LIST_MIN_TOUCH_TARGET,
  PRACTICE_LIST_SHADOW_OFFSET,
} from "./practiceListLayout";

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

/** Previous Practice list used RetroButton `md` (52pt) plus an extra HardShadow. */
const PREVIOUS_MD_FACE_HEIGHT = 52;
const PREVIOUS_MD_FONT_SIZE = 17;

assert(
  PRACTICE_LIST_FACE_HEIGHT >= PRACTICE_LIST_MIN_TOUCH_TARGET,
  "practice list buttons keep a 44pt touch target",
);
assert(
  PRACTICE_LIST_FACE_HEIGHT < PREVIOUS_MD_FACE_HEIGHT,
  "practice list buttons are shorter than the old md face",
);
assert(
  PRACTICE_LIST_FONT_SIZE < PREVIOUS_MD_FONT_SIZE,
  "practice list labels are smaller than the old md type",
);
assertEqual(PRACTICE_LIST_SHADOW_OFFSET, 3, "list shadow offset matches RetroButton sm");
assertEqual(PRACTICE_LIST_BORDER_WIDTH, 2.5, "list border matches RetroButton sm");
assertEqual(
  PRACTICE_LIST_CLIP_INSET,
  Math.ceil(PRACTICE_LIST_SHADOW_OFFSET + PRACTICE_LIST_BORDER_WIDTH),
  "clip inset covers shadow offset and border",
);

assert(
  PRACTICE_LIST_CONTENT_STYLE.paddingTop >= PRACTICE_LIST_SHADOW_OFFSET + PRACTICE_LIST_BORDER_WIDTH,
  "top padding clears the translated face and border",
);
assert(
  PRACTICE_LIST_CONTENT_STYLE.paddingLeft >= PRACTICE_LIST_SHADOW_OFFSET + PRACTICE_LIST_BORDER_WIDTH,
  "left padding clears the translated face and border",
);
assert(
  PRACTICE_LIST_CONTENT_STYLE.paddingRight >= PRACTICE_LIST_SHADOW_OFFSET + PRACTICE_LIST_BORDER_WIDTH,
  "right padding clears the hard shadow and border",
);
assert(
  PRACTICE_LIST_CONTENT_STYLE.paddingBottom >= PRACTICE_LIST_SHADOW_OFFSET + PRACTICE_LIST_BORDER_WIDTH,
  "bottom padding clears the hard shadow and border",
);
assertEqual(
  PRACTICE_LIST_CONTENT_STYLE.paddingTop,
  PRACTICE_LIST_CLIP_INSET,
  "content paddingTop uses the clip inset",
);
assertEqual(
  PRACTICE_LIST_CONTENT_STYLE.paddingLeft,
  PRACTICE_LIST_CLIP_INSET,
  "content paddingLeft uses the clip inset",
);
assertEqual(
  PRACTICE_LIST_CONTENT_STYLE.paddingRight,
  PRACTICE_LIST_CLIP_INSET,
  "content paddingRight uses the clip inset",
);
assert(
  PRACTICE_LIST_CONTENT_STYLE.paddingBottom > PRACTICE_LIST_CLIP_INSET,
  "content paddingBottom adds extra room under the last game",
);
assertEqual(
  PRACTICE_LIST_CONTENT_STYLE.paddingBottom,
  PRACTICE_LIST_CLIP_INSET + PRACTICE_LIST_BOTTOM_GAP,
  "content paddingBottom keeps a generous gap above the bottom safe area",
);
assert(PRACTICE_LIST_BOTTOM_GAP >= 16, "bottom scroll gap stays generous after the HOME footer is gone");

assert(PRACTICE_LIST_ITEM_GAP > 0, "list items keep a gap between buttons");
assertEqual(PRACTICE_HEADER_BUTTON_SIZE, 44, "header back button matches RetroIconButton");

console.log("practice list layout: ok");
