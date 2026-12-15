import {
  resolveTriviaQuestionCard,
  layoutTriviaQuestion,
  triviaQuestionLineHeight,
  triviaQuestionMaxCardHeight,
  triviaQuestionTextWidth,
  TRIVIA_ANSWER_AREA_MIN_HEIGHT,
  TRIVIA_COLUMN_PADDING_TOP,
  TRIVIA_QUESTION_BASE_FONT_SIZE,
  TRIVIA_QUESTION_CARD_MIN_HEIGHT,
  TRIVIA_QUESTION_CARD_VERTICAL_CHROME,
  TRIVIA_QUESTION_LINE_HEIGHT_RATIO,
  TRIVIA_QUESTION_MARGIN,
  TRIVIA_QUESTION_MIN_FONT_SIZE,
  TRIVIA_TITLE_MARGIN,
} from "./triviaQuestionLayout";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: boolean, label: string): void {
  if (!condition) {
    throw new Error(label);
  }
}

/** The question from the bug report. 173 characters. */
const LONG_QUESTION =
  "Which piece of written work starts with the line 'Stately, plump Buck Mulligan came from the stairhead, bearing a bowl of lather on which a mirror and a razor lay crossed.'?";

const SHORT_QUESTION = "What is 2 + 2?";
const MEDIUM_QUESTION =
  "Which famous novel opens with a man waking up as an insect one morning?";
const PLACEHOLDER = "Fetching next question...";

/** iPhone SE (2nd/3rd generation), the size called out in the bug. */
const IPHONE_SE_WIDTH = 375;

/**
 * Pessimistic height for the trivia column on that SE, after the status bar,
 * playing header, round badge, and category card. A real column is closer to
 * 500pt. Fitting inside 460pt leaves the answer list a scrollport.
 */
const IPHONE_SE_COLUMN = 460;
const IPHONE_SE_TITLE = 36;

function assertReadable(question: string, textWidth: number, label: string): void {
  const layout = layoutTriviaQuestion(question, textWidth);
  assert(
    layout.fontSize >= TRIVIA_QUESTION_MIN_FONT_SIZE &&
      layout.fontSize <= TRIVIA_QUESTION_BASE_FONT_SIZE,
    `${label}: font ${layout.fontSize} outside 18–24`,
  );
  assertEqual(
    layout.fontSize,
    Math.round(layout.fontSize),
    `${label}: font is a whole point size`,
  );
  assertEqual(
    layout.lineHeight,
    triviaQuestionLineHeight(layout.fontSize),
    `${label}: line height tracks the rendered font`,
  );
  assertEqual(
    layout.lineHeight,
    layout.fontSize * TRIVIA_QUESTION_LINE_HEIGHT_RATIO,
    `${label}: line height ratio`,
  );
  assert(
    layout.cardHeight >= TRIVIA_QUESTION_CARD_MIN_HEIGHT,
    `${label}: card ${layout.cardHeight} is under 140`,
  );
  assert(layout.lineCount >= 1, `${label}: line count`);
  if (layout.fontSize > TRIVIA_QUESTION_MIN_FONT_SIZE) {
    assertEqual(
      layout.cardHeight,
      TRIVIA_QUESTION_CARD_MIN_HEIGHT,
      `${label}: card grows only after the font hits 18pt`,
    );
  }
}

/** Question-card sizing. Run via `npm test`. */
export function runTriviaQuestionLayoutTests(): void {
  assertEqual(LONG_QUESTION.length, 173, "ticket question length");
  assertEqual(TRIVIA_QUESTION_MIN_FONT_SIZE, 18, "minimum font");
  assertEqual(TRIVIA_QUESTION_BASE_FONT_SIZE, 24, "base font");
  assertEqual(TRIVIA_QUESTION_LINE_HEIGHT_RATIO, 1.25, "leading-tight ratio");
  assertEqual(triviaQuestionLineHeight(24), 30, "24pt line height");
  assertEqual(triviaQuestionLineHeight(18), 22.5, "18pt line height");

  assertEqual(triviaQuestionTextWidth(375), 271, "SE text width");
  assertEqual(triviaQuestionTextWidth(430), 326, "large phone text width");
  assertEqual(triviaQuestionTextWidth(320), 216, "narrow phone text width");
  assertEqual(triviaQuestionTextWidth(100), 0, "width below the chrome");
  assertEqual(triviaQuestionTextWidth(0), 0, "zero width");
  assertEqual(triviaQuestionTextWidth(-20), 0, "negative width");
  assertEqual(triviaQuestionTextWidth(Number.NaN), 0, "NaN width");

  const seWidth = triviaQuestionTextWidth(IPHONE_SE_WIDTH);

  const short = layoutTriviaQuestion(SHORT_QUESTION, seWidth);
  assertEqual(short.fontSize, 24, "short font");
  assertEqual(short.lineHeight, 30, "short line height");
  assertEqual(short.cardHeight, 140, "short card");
  assertEqual(short.lineCount, 1, "short lines");

  const placeholder = layoutTriviaQuestion(PLACEHOLDER, seWidth);
  assertEqual(placeholder.fontSize, 24, "placeholder font");
  assertEqual(placeholder.lineHeight, 30, "placeholder line height");
  assertEqual(placeholder.cardHeight, 140, "placeholder card");

  const medium = layoutTriviaQuestion(MEDIUM_QUESTION, seWidth);
  assertEqual(medium.fontSize, 21, "medium font stays above the floor");
  assertEqual(medium.lineHeight, 26.25, "medium line height scales");
  assertEqual(medium.cardHeight, 140, "medium card stays 140");
  assert(medium.lineHeight < 30, "medium lines are not stuck at the 24pt leading");

  const long = layoutTriviaQuestion(LONG_QUESTION, seWidth);
  assertEqual(long.fontSize, 18, "long font floors at 18");
  assertEqual(long.lineHeight, 22.5, "long line height is 1.25 × 18, not 30");
  assert(long.lineHeight < 30, "long lines do not keep the 24pt gap");
  assert(long.cardHeight > 140, "long card grows");
  assertEqual(long.cardHeight, 198, "long card height on SE");
  assert(long.lineCount >= 5, "long question wraps past the old 4-line cap");

  const at120 = layoutTriviaQuestion(LONG_QUESTION.slice(0, 120), seWidth);
  assertEqual(at120.fontSize, 18, "120-char font");
  assertEqual(at120.lineHeight, 22.5, "120-char line height");
  assert(at120.cardHeight > 140, "120-char card grows");

  const over200 = `${LONG_QUESTION} Name the novel and the author.`;
  assert(over200.length > 200, `fixture is ${over200.length} characters`);
  const at200 = layoutTriviaQuestion(over200, seWidth);
  assertEqual(at200.fontSize, 18, "200-char font");
  assertEqual(at200.lineHeight, 22.5, "200-char line height");
  assert(at200.cardHeight >= long.cardHeight, "200-char card is at least as tall");

  const wide = layoutTriviaQuestion(LONG_QUESTION, triviaQuestionTextWidth(430));
  assert(wide.fontSize >= long.fontSize, "wider phone does not shrink further");
  assert(wide.cardHeight <= long.cardHeight, "wider phone card is not taller");
  assertEqual(wide.lineHeight, wide.fontSize * 1.25, "wide line height");

  const narrow = layoutTriviaQuestion(LONG_QUESTION, triviaQuestionTextWidth(320));
  assertEqual(narrow.fontSize, 18, "narrow phone floor");
  assertEqual(narrow.lineHeight, 22.5, "narrow phone line height");
  assert(narrow.cardHeight >= long.cardHeight, "narrow phone card grows at least as much");

  assertEqual(layoutTriviaQuestion("", seWidth).fontSize, 24, "empty question");
  assertEqual(layoutTriviaQuestion("   ", seWidth).cardHeight, 140, "blank question");
  assertEqual(layoutTriviaQuestion(LONG_QUESTION, 0).fontSize, 24, "unknown width does not shrink");
  assertEqual(
    layoutTriviaQuestion(LONG_QUESTION, Number.NaN).cardHeight,
    140,
    "NaN width keeps the minimum card",
  );

  const hugeWord = layoutTriviaQuestion("A".repeat(400), seWidth);
  assertEqual(hugeWord.fontSize, 18, "unbroken word floor");
  assertEqual(hugeWord.lineHeight, 22.5, "unbroken word line height");
  assert(hugeWord.cardHeight > 140, "unbroken word grows the card");

  for (const width of [216, 240, 271, 300, 326, 400]) {
    for (const prompt of [
      "",
      SHORT_QUESTION,
      PLACEHOLDER,
      MEDIUM_QUESTION,
      LONG_QUESTION,
      "word ".repeat(80),
    ]) {
      assertReadable(prompt, width, `w${width} “${prompt.slice(0, 24)}”`);
    }
  }

  assertEqual(triviaQuestionMaxCardHeight(0, 32), Number.POSITIVE_INFINITY, "unmeasured column");
  assertEqual(
    triviaQuestionMaxCardHeight(Number.NaN, 32),
    Number.POSITIVE_INFINITY,
    "NaN column",
  );
  assertEqual(triviaQuestionMaxCardHeight(500, 32), 332, "500pt column");
  assertEqual(triviaQuestionMaxCardHeight(500, 0), 364, "missing title");
  assertEqual(triviaQuestionMaxCardHeight(500, Number.NaN), 364, "NaN title");
  assertEqual(triviaQuestionMaxCardHeight(100, 80), 140, "tiny column never goes under 140");

  const seMax = triviaQuestionMaxCardHeight(IPHONE_SE_COLUMN, IPHONE_SE_TITLE);
  const seCard = resolveTriviaQuestionCard({
    question: LONG_QUESTION,
    textWidth: seWidth,
    maxCardHeight: seMax,
    measuredTextHeight: 0,
  });
  assertEqual(seCard.fontSize, 18, "SE long font");
  assertEqual(seCard.lineHeight, 22.5, "SE long line height");
  assert(seCard.cardHeight > 140, "SE long card grows");
  assert(seCard.cardHeight <= seMax, "SE long card leaves an answer slot");
  assertEqual(seCard.questionScrolls, false, "SE long question fits without an inner scroll");
  const seUsed =
    TRIVIA_COLUMN_PADDING_TOP +
    IPHONE_SE_TITLE +
    TRIVIA_TITLE_MARGIN +
    seCard.cardHeight +
    TRIVIA_QUESTION_MARGIN +
    TRIVIA_ANSWER_AREA_MIN_HEIGHT;
  assert(seUsed <= IPHONE_SE_COLUMN, `SE column overflow: used ${seUsed}`);

  const seShort = resolveTriviaQuestionCard({
    question: SHORT_QUESTION,
    textWidth: seWidth,
    maxCardHeight: seMax,
    measuredTextHeight: 30,
  });
  assertEqual(seShort.fontSize, 24, "measured short font");
  assertEqual(seShort.lineHeight, 30, "measured short line height");
  assertEqual(seShort.cardHeight, 140, "measured short card stays 140");
  assertEqual(seShort.questionScrolls, false, "measured short does not scroll");

  const measuredGrowth = resolveTriviaQuestionCard({
    question: LONG_QUESTION,
    textWidth: seWidth,
    maxCardHeight: seMax,
    measuredTextHeight: 180,
  });
  assertEqual(
    measuredGrowth.cardHeight,
    180 + TRIVIA_QUESTION_CARD_VERTICAL_CHROME,
    "measured text replaces the estimate",
  );
  assertEqual(measuredGrowth.questionScrolls, false, "measured growth still fits on SE");
  assertEqual(measuredGrowth.fontSize, 18, "measured growth keeps the floor");
  assertEqual(measuredGrowth.lineHeight, 22.5, "measured growth keeps the line height");

  const capped = resolveTriviaQuestionCard({
    question: LONG_QUESTION,
    textWidth: seWidth,
    maxCardHeight: seMax,
    measuredTextHeight: 5000,
  });
  assertEqual(capped.questionScrolls, true, "over-tall question scrolls inside the card");
  assertEqual(capped.cardHeight, seMax, "cap keeps the answer slot");
  assertEqual(capped.fontSize, 18, "capped font");
  assertEqual(capped.lineHeight, 22.5, "capped line height stays proportional");

  const tiny = resolveTriviaQuestionCard({
    question: "word ".repeat(80),
    textWidth: triviaQuestionTextWidth(320),
    maxCardHeight: 100,
    measuredTextHeight: 800,
  });
  assertEqual(tiny.cardHeight, 140, "cap never shrinks the card below 140");
  assertEqual(tiny.questionScrolls, true, "a tiny column scrolls the question");
  assertEqual(tiny.fontSize, 18, "tiny column font floor");
  assertEqual(tiny.lineHeight, 22.5, "tiny column line height");

  const uncapped = resolveTriviaQuestionCard({
    question: LONG_QUESTION,
    textWidth: seWidth,
    maxCardHeight: Number.POSITIVE_INFINITY,
    measuredTextHeight: 0,
  });
  assertEqual(uncapped.questionScrolls, false, "unmeasured column does not inner-scroll");
  assertEqual(uncapped.cardHeight, long.cardHeight, "unmeasured column uses the estimate");
}

runTriviaQuestionLayoutTests();
