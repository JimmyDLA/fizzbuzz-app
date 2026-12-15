/**
 * Sizing for the Trivia question card.
 *
 * The card used to be a fixed 140pt box with `adjustsFontSizeToFit` and no
 * floor. Long questions shrank until the glyphs were unreadable, and iOS kept
 * the original line height, so the tiny lines sat far apart. Short questions
 * still use 24pt in a 140pt card. Longer ones step down to 18pt, and the card
 * grows once 18pt no longer fits. Line height is always 1.25× the font size
 * actually used (Tailwind `leading-tight`, which the 24pt question already
 * had), so the gap scales with the glyphs.
 */

export const TRIVIA_QUESTION_BASE_FONT_SIZE = 24;
export const TRIVIA_QUESTION_MIN_FONT_SIZE = 18;
/** Proportional line height. 24 × 1.25 = 30, matching `leading-tight`. */
export const TRIVIA_QUESTION_LINE_HEIGHT_RATIO = 1.25;
export const TRIVIA_QUESTION_CARD_MIN_HEIGHT = 140;

/** `px-6` on the trivia screen. */
export const TRIVIA_SCREEN_PADDING_X = 24;
/** `pt-2` on the trivia column. */
export const TRIVIA_COLUMN_PADDING_TOP = 8;
/** `mb-4` under the round title. */
export const TRIVIA_TITLE_MARGIN = 16;
/** `mb-6` under the question card. */
export const TRIVIA_QUESTION_MARGIN = 24;
export const TRIVIA_CARD_BORDER = 4;
export const TRIVIA_CARD_PADDING = 16;
/** Extra inset that used to be `px-2` on the question text. */
export const TRIVIA_TEXT_PADDING_X = 8;

/**
 * One answer row stays on screen (button min height 72 plus its wrapper
 * margin) so the rest of the list can scroll into view on a short phone.
 */
export const TRIVIA_ANSWER_AREA_MIN_HEIGHT = 88;

export const TRIVIA_QUESTION_CARD_VERTICAL_CHROME =
  TRIVIA_CARD_PADDING * 2 + TRIVIA_CARD_BORDER * 2;

export const TRIVIA_QUESTION_HORIZONTAL_CHROME =
  TRIVIA_SCREEN_PADDING_X * 2 +
  TRIVIA_CARD_BORDER * 2 +
  TRIVIA_CARD_PADDING * 2 +
  TRIVIA_TEXT_PADDING_X * 2;

/**
 * Average advance of a font-black glyph, as a fraction of the font size.
 * Wide enough that a long question shrinks before it overflows the minimum
 * card; narrow enough that a one- or two-line question stays at 24pt.
 */
const CHAR_WIDTH_RATIO = 0.56;
const SPACE_WIDTH_RATIO = 0.3;

const QUESTION_INNER_HEIGHT =
  TRIVIA_QUESTION_CARD_MIN_HEIGHT - TRIVIA_QUESTION_CARD_VERTICAL_CHROME;

export interface TriviaQuestionLayout {
  fontSize: number;
  lineHeight: number;
  /** Yellow card height, including its padding and border. At least 140. */
  cardHeight: number;
  lineCount: number;
}

export interface TriviaQuestionCard {
  fontSize: number;
  lineHeight: number;
  cardHeight: number;
  /** The question itself scrolls inside the card so the answers keep a slot. */
  questionScrolls: boolean;
}

export function triviaQuestionLineHeight(fontSize: number): number {
  return fontSize * TRIVIA_QUESTION_LINE_HEIGHT_RATIO;
}

/** Glyph width inside the question card for a window width, in points. */
export function triviaQuestionTextWidth(screenWidth: number): number {
  if (!Number.isFinite(screenWidth) || screenWidth <= 0) return 0;
  return Math.max(0, screenWidth - TRIVIA_QUESTION_HORIZONTAL_CHROME);
}

/**
 * Tallest the question card can be while leaving the title and a scrollable
 * answer slot inside the trivia column. `Infinity` when the column has not
 * been measured yet.
 */
export function triviaQuestionMaxCardHeight(
  columnHeight: number,
  titleHeight: number,
): number {
  if (!Number.isFinite(columnHeight) || columnHeight <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  const title =
    Number.isFinite(titleHeight) && titleHeight > 0 ? titleHeight : 0;
  const available =
    columnHeight -
    TRIVIA_COLUMN_PADDING_TOP -
    title -
    TRIVIA_TITLE_MARGIN -
    TRIVIA_QUESTION_MARGIN -
    TRIVIA_ANSWER_AREA_MIN_HEIGHT;
  return Math.max(TRIVIA_QUESTION_CARD_MIN_HEIGHT, Math.floor(available));
}

function normalizeQuestion(question: string): string {
  return String(question ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function countLines(text: string, fontSize: number, textWidth: number): number {
  if (!text || textWidth <= 0) return 1;
  const charWidth = fontSize * CHAR_WIDTH_RATIO;
  const spaceWidth = fontSize * SPACE_WIDTH_RATIO;
  if (charWidth <= 0) return 1;

  const charsPerLine = Math.max(1, Math.floor(textWidth / charWidth));
  let lines = 1;
  let used = 0;

  for (const word of text.split(" ")) {
    if (!word) continue;
    if (word.length > charsPerLine) {
      if (used > 0) {
        lines += 1;
        used = 0;
      }
      const fullLines = Math.ceil(word.length / charsPerLine);
      lines += fullLines - 1;
      const remainder = word.length % charsPerLine;
      used = (remainder === 0 ? charsPerLine : remainder) * charWidth;
      continue;
    }

    const wordWidth = word.length * charWidth;
    const gap = used === 0 ? 0 : spaceWidth;
    if (used + gap + wordWidth > textWidth) {
      lines += 1;
      used = wordWidth;
    } else {
      used += gap + wordWidth;
    }
  }

  return lines;
}

function cardHeightFor(lineCount: number, fontSize: number): number {
  const needed =
    lineCount * triviaQuestionLineHeight(fontSize) +
    TRIVIA_QUESTION_CARD_VERTICAL_CHROME;
  return Math.max(TRIVIA_QUESTION_CARD_MIN_HEIGHT, Math.ceil(needed));
}

/**
 * Largest font from 24pt down to 18pt whose estimated lines fit in the 140pt
 * card. Below that, the font stays at 18pt and the card grows.
 */
export function layoutTriviaQuestion(
  question: string,
  textWidth: number,
): TriviaQuestionLayout {
  const text = normalizeQuestion(question);
  const width = Number.isFinite(textWidth) && textWidth > 0 ? textWidth : 0;

  if (!text || width === 0) {
    return {
      fontSize: TRIVIA_QUESTION_BASE_FONT_SIZE,
      lineHeight: triviaQuestionLineHeight(TRIVIA_QUESTION_BASE_FONT_SIZE),
      cardHeight: TRIVIA_QUESTION_CARD_MIN_HEIGHT,
      lineCount: 1,
    };
  }

  for (
    let fontSize = TRIVIA_QUESTION_BASE_FONT_SIZE;
    fontSize >= TRIVIA_QUESTION_MIN_FONT_SIZE;
    fontSize -= 1
  ) {
    const lineCount = countLines(text, fontSize, width);
    const textHeight = lineCount * triviaQuestionLineHeight(fontSize);
    if (textHeight <= QUESTION_INNER_HEIGHT + 0.01) {
      return {
        fontSize,
        lineHeight: triviaQuestionLineHeight(fontSize),
        cardHeight: TRIVIA_QUESTION_CARD_MIN_HEIGHT,
        lineCount,
      };
    }
  }

  const lineCount = countLines(
    text,
    TRIVIA_QUESTION_MIN_FONT_SIZE,
    width,
  );
  return {
    fontSize: TRIVIA_QUESTION_MIN_FONT_SIZE,
    lineHeight: triviaQuestionLineHeight(TRIVIA_QUESTION_MIN_FONT_SIZE),
    cardHeight: cardHeightFor(lineCount, TRIVIA_QUESTION_MIN_FONT_SIZE),
    lineCount,
  };
}

/**
 * Card frame the UI should render. A measured text height replaces the
 * estimate, and a column cap scrolls the question instead of covering answers.
 */
export function resolveTriviaQuestionCard(input: {
  question: string;
  textWidth: number;
  maxCardHeight: number;
  measuredTextHeight: number;
}): TriviaQuestionCard {
  const predicted = layoutTriviaQuestion(input.question, input.textWidth);
  const maxCard = Number.isFinite(input.maxCardHeight)
    ? Math.max(TRIVIA_QUESTION_CARD_MIN_HEIGHT, input.maxCardHeight)
    : Number.POSITIVE_INFINITY;
  const measured = input.measuredTextHeight;
  const needed =
    Number.isFinite(measured) && measured > 0
      ? measured + TRIVIA_QUESTION_CARD_VERTICAL_CHROME
      : predicted.cardHeight;
  const questionScrolls = needed > maxCard + 0.5;
  const cardHeight = questionScrolls
    ? maxCard
    : Math.max(TRIVIA_QUESTION_CARD_MIN_HEIGHT, Math.ceil(needed - 1e-6));

  return {
    fontSize: predicted.fontSize,
    lineHeight: predicted.lineHeight,
    cardHeight,
    questionScrolls,
  };
}
