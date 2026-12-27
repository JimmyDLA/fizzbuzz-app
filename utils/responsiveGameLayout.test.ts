import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CYCLONE_ASPECT,
  GAME_SURFACE_LIST,
  IPAD_9TH_GEN_PORTRAIT,
  IPHONE_PORTRAIT,
  MATH_BUTTON_WIDTH_RATIO,
  PERFECTION_HEADER_TRAY_BUDGET,
  cycloneContentFits,
  cycloneRingLayout,
  mathAnswerButtonLayout,
  mathProblemColumnHeight,
  miniGameContainerSize,
  perfectionBoardSize,
  perfectionColumnHeight,
  practiceModalBottomPadding,
  PRACTICE_MODAL_BOTTOM_GAP,
  type GameSurface,
} from "./responsiveGameLayout";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertClose(actual: number, expected: number, label: string, epsilon = 0.51): void {
  if (Math.abs(actual - expected) > epsilon) {
    throw new Error(`${label}: expected ${expected} ± ${epsilon}, got ${actual}`);
  }
}

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

const SURFACES: GameSurface[] = ["live", "betting", "practice"];

assertEqual(GAME_SURFACE_LIST.length, 3, "helper lists live, betting, and practice");

assertEqual(
  practiceModalBottomPadding(0),
  PRACTICE_MODAL_BOTTOM_GAP,
  "iPad home-button Practice uses the 16pt gap alone",
);
assertEqual(
  practiceModalBottomPadding(34),
  50,
  "iPhone Practice padding is the home indicator plus 16pt",
);
assertEqual(practiceModalBottomPadding(-8), 16, "negative insets collapse to the 16pt gap");

const ipadLive = miniGameContainerSize(IPAD_9TH_GEN_PORTRAIT, "live");
const ipadBetting = miniGameContainerSize(IPAD_9TH_GEN_PORTRAIT, "betting");
const ipadPractice = miniGameContainerSize(IPAD_9TH_GEN_PORTRAIT, "practice");
const iphoneLive = miniGameContainerSize(IPHONE_PORTRAIT, "live");
const iphoneBetting = miniGameContainerSize(IPHONE_PORTRAIT, "betting");
const iphonePractice = miniGameContainerSize(IPHONE_PORTRAIT, "practice");

assertEqual(ipadLive.width, 810, "iPad live mini-games use the full 810pt width");
assertEqual(ipadLive.height, 912, "iPad live container is 912pt after game chrome");
assertEqual(ipadBetting.height, 876, "iPad betting container subtracts the betting mark");
assertEqual(ipadPractice.width, 762, "iPad Practice subtracts the modal px-6 gutters");
assertEqual(ipadPractice.height, 900, "iPad Practice container fits the 1080pt viewport");
assertEqual(iphoneLive.height, 615, "iPhone live container is 615pt after game chrome");
assertEqual(iphonePractice.width, 342, "iPhone Practice subtracts the modal px-6 gutters");

for (const device of [IPHONE_PORTRAIT, IPAD_9TH_GEN_PORTRAIT]) {
  const label = `${device.width}x${device.height}`;
  for (const surface of SURFACES) {
    const container = miniGameContainerSize(device, surface);
    assert(container.width > 0 && container.height > 0, `${label} ${surface} container is measurable`);

    const board = perfectionBoardSize(container.width, container.height);
    const perfectionUsed = perfectionColumnHeight(container.width, container.height);
    assert(board > 0, `${label} ${surface} Perfection board stays positive`);
    assert(
      perfectionUsed <= container.height,
      `${label} ${surface} Perfection column fits (${perfectionUsed} <= ${container.height})`,
    );
    assert(
      board <= container.width - 16,
      `${label} ${surface} Perfection board stays inside the padded width`,
    );
    assertEqual(
      board,
      Math.floor(
        Math.min(container.width - 16, container.height - PERFECTION_HEADER_TRAY_BUDGET),
      ),
      `${label} ${surface} Perfection uses min(width, height - headerAndTrayBudget)`,
    );

    const math = mathAnswerButtonLayout(container.width, container.height);
    const mathUsed = mathProblemColumnHeight(container.width, container.height);
    assert(math.buttonWidth > 0 && math.buttonHeight > 0, `${label} ${surface} Math buttons stay positive`);
    assert(
      math.buttonHeight <= math.buttonWidth + 0.01,
      `${label} ${surface} Math buttons never grow taller than they are wide`,
    );
    assert(
      mathUsed <= container.height,
      `${label} ${surface} Math column fits without scrolling (${mathUsed} <= ${container.height})`,
    );
    assertClose(
      math.buttonWidth,
      (container.width - 48) * MATH_BUTTON_WIDTH_RATIO,
      `${label} ${surface} Math buttons keep the 48% width`,
    );

    const cyclone = cycloneRingLayout(container.width, container.height);
    assert(
      cyclone.gameAreaWidth <= container.width + 0.01,
      `${label} ${surface} Cyclone ring stays inside the container width`,
    );
    assert(
      cyclone.gameAreaHeight <= container.height + 0.01,
      `${label} ${surface} Cyclone ring stays inside the container height`,
    );
    assertClose(
      cyclone.size,
      Math.min(container.width, container.height / CYCLONE_ASPECT),
      `${label} ${surface} Cyclone size is min(width, height / 1.1)`,
    );
    assert(
      cycloneContentFits(container.width, container.height),
      `${label} ${surface} Cyclone LEDs, target arrow, and stop button stay inside the ring`,
    );
  }
}

const iphoneLiveBoard = perfectionBoardSize(iphoneLive.width, iphoneLive.height);
assert(
  iphoneLiveBoard >= 340,
  "iPhone live Perfection board stays close to the padded width",
);
assertEqual(
  Math.round(mathAnswerButtonLayout(iphoneLive.width, iphoneLive.height).buttonHeight),
  Math.round(mathAnswerButtonLayout(iphoneLive.width, iphoneLive.height).buttonWidth),
  "iPhone live Math answers stay square",
);
assertEqual(
  cycloneRingLayout(iphoneLive.width, iphoneLive.height).size,
  iphoneLive.width,
  "iPhone live Cyclone still sizes the ring from the full container width",
);

const ipadLiveBoard = perfectionBoardSize(ipadLive.width, ipadLive.height);
assert(
  ipadLiveBoard < ipadLive.width - 16,
  "iPad live Perfection shrinks the square board to the remaining height",
);
assert(
  mathAnswerButtonLayout(ipadLive.width, ipadLive.height).buttonHeight <
    mathAnswerButtonLayout(ipadLive.width, ipadLive.height).buttonWidth,
  "iPad live Math shortens the square answers so both rows stay on screen",
);
assertEqual(
  cycloneRingLayout(ipadLive.width, ipadLive.height).size,
  ipadLive.width,
  "iPad live Cyclone can still use the full 810pt width",
);
assert(
  cycloneRingLayout(ipadBetting.width, ipadBetting.height).size < ipadBetting.width,
  "iPad betting Cyclone shrinks the 1.1× ring to the shorter container",
);
assertEqual(
  cycloneRingLayout(ipadPractice.width, ipadPractice.height).size,
  ipadPractice.width,
  "iPad Practice Cyclone sizes from the modal container, not the 810pt window",
);

const previousIpadPracticeRoot = IPAD_9TH_GEN_PORTRAIT.height * 1.3;
assert(
  previousIpadPracticeRoot > IPAD_9TH_GEN_PORTRAIT.height,
  "the old Practice h-[130%] root was taller than the iPad viewport",
);
assertEqual(
  ipadPractice.height +
    IPAD_9TH_GEN_PORTRAIT.top +
    practiceModalBottomPadding(IPAD_9TH_GEN_PORTRAIT.bottom) +
    80 +
    64,
  IPAD_9TH_GEN_PORTRAIT.height,
  "fixed Practice chrome plus the mini-game container equals the iPad viewport",
);

const unconstrainedIpadPerfection = ipadLive.width - 16 + PERFECTION_HEADER_TRAY_BUDGET;
assert(
  unconstrainedIpadPerfection - ipadLive.height >= 140,
  "the old w-full aspect-square Perfection board overflowed iPad live by ~146pt",
);

const unconstrainedIpadMathButtons = ((ipadLive.width - 48) * MATH_BUTTON_WIDTH_RATIO) * 2;
const unconstrainedIpadMath =
  8 + 56 + 180 + 32 + unconstrainedIpadMathButtons;
assert(
  unconstrainedIpadMath - ipadLive.height >= 90,
  "the old square Math answers overflowed iPad live by ~95pt",
);
assert(
  unconstrainedIpadMath - ipadBetting.height >= 125,
  "the old square Math answers overflowed iPad betting by ~131pt",
);

assertClose(
  810 * CYCLONE_ASPECT,
  891,
  "the old Cyclone game area was SCREEN_WIDTH * 1.1 = 891pt on iPad",
);
assert(
  891 > ipadBetting.height,
  "the old 891pt Cyclone ring clipped iPad betting rounds",
);
assert(
  810 > ipadPractice.width,
  "the old window-width Cyclone ring spilled horizontally in iPad Practice",
);

const practiceSource = readRepo("components/PracticeModal.tsx");
assert(!practiceSource.includes("h-[130%]"), "PracticeModal no longer uses a 130% tall root");
assert(!practiceSource.includes("pb-32"), "PracticeModal no longer uses oversized pb-32");
assert(!practiceSource.includes("mb-32"), "PracticeModal no longer uses oversized mb-32");
assert(practiceSource.includes("useSafeAreaInsets"), "PracticeModal reads safe-area insets");
assert(practiceSource.includes("practiceModalBottomPadding"), "PracticeModal uses the shared bottom padding helper");
assert(practiceSource.includes("inset-0"), "PracticeModal is a full-screen inset-0 overlay");

const perfectionSource = readRepo("components/games/PerfectionUI.tsx");
assert(!perfectionSource.includes("aspect-square"), "Perfection board is no longer unconstrained aspect-square");
assert(perfectionSource.includes("perfectionBoardSize"), "Perfection sizes the board with the shared helper");
assert(perfectionSource.includes("alignSelf"), "Perfection centers the measured board");
assert(perfectionSource.includes("horizontal"), "Perfection keeps the horizontal shape tray");
assert(
  !perfectionSource.includes("showsVerticalScrollIndicator") &&
    (perfectionSource.match(/<ScrollView/g) ?? []).length === 1,
  "Perfection keeps a single horizontal tray ScrollView and no vertical scroller",
);
assert(
  perfectionSource.includes("boardSize"),
  "Perfection remeasures drag hit-testing when boardSize changes",
);

const mathSource = readRepo("components/games/MathProblemUI.tsx");
assert(!mathSource.includes("aspectRatio: 1"), "Math answers are no longer forced square by aspectRatio");
assert(mathSource.includes("mathAnswerButtonLayout"), "Math Problem uses the shared answer-grid helper");

const cycloneSource = readRepo("components/games/CycloneUI.tsx");
assert(!cycloneSource.includes('Dimensions.get("window")'), "Cyclone no longer sizes from module-level window width");
assert(cycloneSource.includes("cycloneRingLayout"), "Cyclone sizes the ring with the shared helper");
assert(cycloneSource.includes("onLayout"), "Cyclone measures its container");

console.log("responsive game layout: ok");
