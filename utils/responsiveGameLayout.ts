/**
 * Height-aware mini-game sizing for short 4:3 viewports such as iPad 9th gen
 * (810 × 1080 pt). Live, betting-round, and Practice chrome are modeled so
 * Perfection, Math Problem, and Cyclone can shrink to the container instead of
 * clipping the bottom of the screen. iPhone live layouts stay width-constrained
 * and keep their original proportions.
 */

export const IPHONE_PORTRAIT = {
  width: 390,
  height: 844,
  top: 47,
  bottom: 34,
} as const;

export const IPAD_9TH_GEN_PORTRAIT = {
  width: 810,
  height: 1080,
  top: 20,
  bottom: 0,
} as const;

export type PortraitDevice = {
  width: number;
  height: number;
  top: number;
  bottom: number;
};

export type GameSurface = "live" | "betting" | "practice";

export const GAME_SURFACE_LIST: GameSurface[] = ["live", "betting", "practice"];

/** `pt-12` on the live playing column. */
export const GAME_PLAYING_PADDING_TOP = 48;
/** Round badge (`py-1` + `text-xs` + `border-2`) plus `mb-2`. */
export const GAME_ROUND_BADGE_BLOCK = 36;
/** Category title card height 52 plus `marginBottom` 12. */
export const GAME_HEADER_CARD_BLOCK = 64;
/** Betting-round mark, same chrome as the round badge, plus `mb-2`. */
export const GAME_BETTING_MARK_BLOCK = 36;

/** Practice `px-6`. */
export const PRACTICE_HORIZONTAL_PADDING = 24;
/** Practice header row (title stack / 48pt close) plus `mb-6`. */
export const PRACTICE_HEADER_BLOCK = 80;
/** Practice playing column `pt-16`. */
export const PRACTICE_PLAYING_PADDING_TOP = 64;
/** Standard gap under Practice content, added to the home-indicator inset. */
export const PRACTICE_MODAL_BOTTOM_GAP = 16;

export const PERFECTION_HORIZONTAL_PADDING = 8;
/** `mt-2` + `text-5xl` score + `mb-6`. */
export const PERFECTION_HEADER_HEIGHT = 80;
/** `my-4` + instruction line. */
export const PERFECTION_INSTRUCTION_HEIGHT = 48;
/** `mt-2` + `h-28` tray + `mb-4`. */
export const PERFECTION_TRAY_HEIGHT = 136;
export const PERFECTION_HEADER_TRAY_BUDGET =
  PERFECTION_HEADER_HEIGHT +
  PERFECTION_INSTRUCTION_HEIGHT +
  PERFECTION_TRAY_HEIGHT;

/** `px-6` on the Math Problem column. */
export const MATH_SCREEN_PADDING_X = 24;
/** `pt-2` on the Math Problem column. */
export const MATH_PADDING_TOP = 8;
/** `text-2xl` title (`leading` 32) plus `mb-6`. */
export const MATH_TITLE_BLOCK = 56;
/** Question card height 140 plus `mb-10`. */
export const MATH_QUESTION_BLOCK = 180;
/** `mb-4` under each answer row. */
export const MATH_ROW_GAP = 16;
/** Neo-brutalist answer shadow that hangs below the last row. */
export const MATH_SHADOW_SLACK = 4;
export const MATH_BUTTON_WIDTH_RATIO = 0.48;
export const MATH_ANSWER_ROWS = 2;

export const CYCLONE_ASPECT = 1.1;
export const CYCLONE_CENTER_X_RATIO = 0.5;
export const CYCLONE_CENTER_Y_RATIO = 0.55;
export const CYCLONE_RADIUS_RATIO = 0.38;
export const CYCLONE_STOP_BUTTON_SIZE = 100;
export const CYCLONE_BULB_SIZE = 16;
export const CYCLONE_ARROW_BLOCK = 45;

export type CycloneRingLayout = {
  size: number;
  gameAreaWidth: number;
  gameAreaHeight: number;
  centerX: number;
  centerY: number;
  radius: number;
};

export type MathAnswerButtonLayout = {
  buttonWidth: number;
  buttonHeight: number;
  innerWidth: number;
};

function finiteNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function practiceModalBottomPadding(insetBottom: number): number {
  const inset = Number.isFinite(insetBottom) && insetBottom > 0 ? insetBottom : 0;
  return inset + PRACTICE_MODAL_BOTTOM_GAP;
}

export function miniGameContainerSize(
  device: PortraitDevice,
  surface: GameSurface,
): { width: number; height: number } {
  const width = finiteNonNegative(device.width);
  const height = finiteNonNegative(device.height);
  const top = finiteNonNegative(device.top);
  const bottom = finiteNonNegative(device.bottom);

  if (surface === "practice") {
    return {
      width: Math.max(0, width - PRACTICE_HORIZONTAL_PADDING * 2),
      height: Math.max(
        0,
        height -
          top -
          practiceModalBottomPadding(bottom) -
          PRACTICE_HEADER_BLOCK -
          PRACTICE_PLAYING_PADDING_TOP,
      ),
    };
  }

  let containerHeight =
    height -
    top -
    bottom -
    GAME_PLAYING_PADDING_TOP -
    GAME_ROUND_BADGE_BLOCK -
    GAME_HEADER_CARD_BLOCK;
  if (surface === "betting") {
    containerHeight -= GAME_BETTING_MARK_BLOCK;
  }

  return {
    width,
    height: Math.max(0, containerHeight),
  };
}

/**
 * Square 4×4 board that fits the measured Perfection column.
 * `boardSize = min(availableWidth, availableHeight - headerAndTrayBudget)`.
 */
export function perfectionBoardSize(
  availableWidth: number,
  availableHeight: number,
): number {
  const innerWidth = Math.max(
    0,
    finiteNonNegative(availableWidth) - PERFECTION_HORIZONTAL_PADDING * 2,
  );
  const heightBudget = Math.max(
    0,
    finiteNonNegative(availableHeight) - PERFECTION_HEADER_TRAY_BUDGET,
  );
  return Math.floor(Math.min(innerWidth, heightBudget));
}

export function perfectionColumnHeight(
  availableWidth: number,
  availableHeight: number,
): number {
  return (
    PERFECTION_HEADER_TRAY_BUDGET +
    perfectionBoardSize(availableWidth, availableHeight)
  );
}

export function mathAnswerButtonLayout(
  availableWidth: number,
  availableHeight: number,
): MathAnswerButtonLayout {
  const innerWidth = Math.max(
    0,
    finiteNonNegative(availableWidth) - MATH_SCREEN_PADDING_X * 2,
  );
  const buttonWidth = innerWidth * MATH_BUTTON_WIDTH_RATIO;
  const chrome =
    MATH_PADDING_TOP +
    MATH_TITLE_BLOCK +
    MATH_QUESTION_BLOCK +
    MATH_ROW_GAP * MATH_ANSWER_ROWS +
    MATH_SHADOW_SLACK;
  const maxButtonHeight = Math.max(
    0,
    (finiteNonNegative(availableHeight) - chrome) / MATH_ANSWER_ROWS,
  );
  const buttonHeight = Math.floor(Math.min(buttonWidth, maxButtonHeight));
  return { buttonWidth, buttonHeight, innerWidth };
}

export function mathProblemColumnHeight(
  availableWidth: number,
  availableHeight: number,
): number {
  const { buttonHeight } = mathAnswerButtonLayout(
    availableWidth,
    availableHeight,
  );
  return (
    MATH_PADDING_TOP +
    MATH_TITLE_BLOCK +
    MATH_QUESTION_BLOCK +
    MATH_ROW_GAP * MATH_ANSWER_ROWS +
    MATH_SHADOW_SLACK +
    buttonHeight * MATH_ANSWER_ROWS
  );
}

/**
 * Ring that fits the measured Cyclone container.
 * `size = min(containerWidth, containerHeight / 1.1)`.
 */
export function cycloneRingLayout(
  containerWidth: number,
  containerHeight: number,
): CycloneRingLayout {
  const width = finiteNonNegative(containerWidth);
  const height = finiteNonNegative(containerHeight);
  const size = Math.min(width, height / CYCLONE_ASPECT);
  return {
    size,
    gameAreaWidth: size,
    gameAreaHeight: size * CYCLONE_ASPECT,
    centerX: size * CYCLONE_CENTER_X_RATIO,
    centerY: size * CYCLONE_CENTER_Y_RATIO,
    radius: size * CYCLONE_RADIUS_RATIO,
  };
}

export function cycloneContentFits(
  containerWidth: number,
  containerHeight: number,
): boolean {
  const layout = cycloneRingLayout(containerWidth, containerHeight);
  if (layout.size <= 0) return false;
  const ringTop = layout.centerY - layout.radius;
  const ringBottom = layout.centerY + layout.radius;
  const ringLeft = layout.centerX - layout.radius;
  const ringRight = layout.centerX + layout.radius;
  const bulbPad = CYCLONE_BULB_SIZE / 2;
  const arrowTop = ringTop - CYCLONE_ARROW_BLOCK;
  const stopHalf = CYCLONE_STOP_BUTTON_SIZE / 2;
  return (
    layout.gameAreaWidth <= containerWidth + 0.01 &&
    layout.gameAreaHeight <= containerHeight + 0.01 &&
    ringLeft - bulbPad >= -0.01 &&
    ringRight + bulbPad <= layout.gameAreaWidth + 0.01 &&
    ringTop - bulbPad >= -0.01 &&
    ringBottom + bulbPad <= layout.gameAreaHeight + 0.01 &&
    arrowTop >= -0.01 &&
    layout.centerX - stopHalf >= -0.01 &&
    layout.centerX + stopHalf <= layout.gameAreaWidth + 0.01 &&
    layout.centerY - stopHalf >= -0.01 &&
    layout.centerY + stopHalf <= layout.gameAreaHeight + 0.01
  );
}
