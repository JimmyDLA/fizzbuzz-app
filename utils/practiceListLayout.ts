/**
 * Practice Mode mini-game list metrics.
 *
 * RetroButton `sm` + a custom face height uses the neo-brutalist layout that
 * translates the face up/left by `offset` and hangs the hard shadow down/right
 * by the same amount. The Practice ScrollView clips overflow, so content
 * padding has to clear that overhang plus the black border on every side.
 */

/** Matches RetroButton `size="sm"` shadow offset. */
export const PRACTICE_LIST_SHADOW_OFFSET = 3;

/** Matches RetroButton `size="sm"` border width. */
export const PRACTICE_LIST_BORDER_WIDTH = 2.5;

/** Compact list face. Still above the 44pt touch-target floor. */
export const PRACTICE_LIST_FACE_HEIGHT = 48;

export const PRACTICE_LIST_MIN_TOUCH_TARGET = 44;

export const PRACTICE_LIST_FONT_SIZE = 14;

export const PRACTICE_LIST_ITEM_GAP = 10;

/** Matches RetroIconButton so the PRACTICE title stays centered. */
export const PRACTICE_HEADER_BUTTON_SIZE = 44;

/**
 * Extra scroll room under the last mini-game now that the list reaches the
 * bottom safe area. SafeAreaView already applies the home-indicator inset.
 */
export const PRACTICE_LIST_BOTTOM_GAP = 24;

/**
 * Clip inset: shadow/face overhang plus the black stroke, rounded up so a
 * fractional border never sits on the clip edge.
 */
export const PRACTICE_LIST_CLIP_INSET = Math.ceil(
  PRACTICE_LIST_SHADOW_OFFSET + PRACTICE_LIST_BORDER_WIDTH,
);

export const PRACTICE_LIST_CONTENT_STYLE = {
  paddingTop: PRACTICE_LIST_CLIP_INSET,
  paddingBottom: PRACTICE_LIST_CLIP_INSET + PRACTICE_LIST_BOTTOM_GAP,
  paddingLeft: PRACTICE_LIST_CLIP_INSET,
  paddingRight: PRACTICE_LIST_CLIP_INSET,
} as const;
