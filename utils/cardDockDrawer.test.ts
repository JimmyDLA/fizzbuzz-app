/**
 * Specialty Card pull-tab drawer helpers: visibility, count copy, theme
 * tokens, layout clearance, and collapsed / expanded / dismiss transitions.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromeTokens } from "./modeSelect";
import {
  CARD_DOCK_BORDER_WIDTH,
  CARD_DOCK_CHART_DEV_CLEARANCE,
  CARD_DOCK_CHART_READY_CLEARANCE,
  CARD_DOCK_CHART_SIT_OUT_CLEARANCE,
  CARD_DOCK_CREAM,
  CARD_DOCK_DRAWER_INITIAL,
  CARD_DOCK_GAME_RESOLUTION_CLEARANCE,
  CARD_DOCK_GAP_ABOVE_CHROME,
  CARD_DOCK_HAND_CAP,
  CARD_DOCK_LOCKED_OPACITY,
  CARD_DOCK_PLAYABLE_OPACITY,
  CARD_DOCK_REDUCE_MOTION_MS,
  CARD_DOCK_SLIDE_MS,
  CARD_DOCK_TAB_RADIUS,
  CARD_DOCK_UNPLAYABLE_OPACITY,
  CARD_DOCK_YELLOW,
  cardDockAnimationMs,
  cardDockBottomOffset,
  cardDockChipOpacity,
  cardDockCountLabel,
  cardDockIsVisible,
  cardDockSwipeCloses,
  cardDockSwipeOpens,
  cardDockThemeTokens,
  cardDockTrayWidth,
  reduceCardDockDrawer,
} from "./cardDockDrawer";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function readRepo(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

assertEqual(CARD_DOCK_HAND_CAP, 2, "hand cap stays 2");
assertEqual(cardDockCountLabel(0), "0/2", "zero cards still formats as 0/2");
assertEqual(cardDockCountLabel(1), "1/2", "one card formats as 1/2");
assertEqual(cardDockCountLabel(2), "2/2", "two cards format as 2/2");
assertEqual(cardDockCountLabel(3), "3/2", "overflow count still shows the raw hand size");
assertEqual(cardDockCountLabel(-1), "0/2", "negative counts clamp to 0");
assertEqual(cardDockCountLabel(1.8), "1/2", "fractional counts floor");
assertEqual(cardDockCountLabel(Number.NaN), "0/2", "NaN counts format as 0/2");

assertEqual(cardDockIsVisible(0, "chart"), false, "hidden at 0 cards on chart");
assertEqual(cardDockIsVisible(0, "wheel"), false, "hidden at 0 cards on wheel");
assertEqual(cardDockIsVisible(0, "resolution"), false, "hidden at 0 cards on resolution");
assertEqual(cardDockIsVisible(1, "chart"), true, "visible on chart with cards");
assertEqual(cardDockIsVisible(2, "wheel"), true, "visible on wheel with cards");
assertEqual(cardDockIsVisible(1, "resolution"), true, "visible on resolution with cards");
assertEqual(cardDockIsVisible(1, "countdown"), false, "hidden during countdown");
assertEqual(cardDockIsVisible(1, "playing"), false, "hidden during playing");
assertEqual(cardDockIsVisible(1, "lobby"), false, "hidden in lobby");
assertEqual(cardDockIsVisible(1, "gameover"), false, "hidden at game over");
assertEqual(cardDockIsVisible(1, undefined), false, "hidden when phase is missing");

assertEqual(cardDockChipOpacity(true, false), CARD_DOCK_LOCKED_OPACITY, "locked chips use 0.45");
assertEqual(cardDockChipOpacity(true, true), CARD_DOCK_LOCKED_OPACITY, "locked wins over playable");
assertEqual(
  cardDockChipOpacity(false, false),
  CARD_DOCK_UNPLAYABLE_OPACITY,
  "unplayable chips use 0.6",
);
assertEqual(
  cardDockChipOpacity(false, true),
  CARD_DOCK_PLAYABLE_OPACITY,
  "playable chips stay fully opaque",
);

const light = cardDockThemeTokens("light");
const dark = cardDockThemeTokens("dark");
const lightChrome = chromeTokens("light");
const darkChrome = chromeTokens("dark");

assertEqual(light.isDark, false, "light tokens are not dark");
assertEqual(dark.isDark, true, "dark tokens are dark");
assertEqual(light.tabFill, CARD_DOCK_YELLOW, "light tab uses the yellow accent");
assertEqual(dark.tabFill, CARD_DOCK_YELLOW, "dark tab keeps the yellow accent");
assertEqual(light.trayFill, CARD_DOCK_CREAM, "light tray is cream");
assertEqual(dark.trayFill, "#18181b", "dark tray uses zinc-900");
assertEqual(light.handleFill, CARD_DOCK_YELLOW, "light collapse handle is yellow");
assertEqual(dark.handleFill, CARD_DOCK_YELLOW, "dark collapse handle stays yellow");
assertEqual(light.border, lightChrome.borderColor, "light border matches chromeTokens");
assertEqual(dark.border, darkChrome.borderColor, "dark border matches chromeTokens");
assertEqual(light.shadow, "#000000", "light hard shadow is black");
assertEqual(dark.shadow, "#ffffff", "dark hard shadow is white");
assertEqual(light.headerInk, "#111111", "light header ink is near-black");
assertEqual(dark.headerInk, "#ffffff", "dark header ink is white");
assertEqual(light.badgeFill, "#111111", "light count badge is a dark pill");
assertEqual(dark.badgeInk, "#FDE047", "dark count badge uses yellow copy");
assertEqual(light.tabInk, "#111111", "light tab ink stays black on yellow");
assertEqual(dark.tabInk, "#111111", "dark tab ink stays black on yellow");

assert(CARD_DOCK_TAB_RADIUS >= 14 && CARD_DOCK_TAB_RADIUS <= 16, "tab radius is 14-16");
assert(
  CARD_DOCK_BORDER_WIDTH >= 2.5 && CARD_DOCK_BORDER_WIDTH <= 3,
  "tab border is 2.5-3px",
);

assertEqual(cardDockTrayWidth(375), 336, "standard iPhone tray caps at max width");
assertEqual(cardDockTrayWidth(320), 308, "narrow iPhone tray keeps a 12pt gutter");
assert(cardDockTrayWidth(320) <= 320, "narrow tray fits the screen");
assert(cardDockTrayWidth(390) <= 390, "modern iPhone tray fits the screen");

const chartBottom = cardDockBottomOffset({
  surface: "chart",
  bottomInset: 34,
  gamePhase: "chart",
});
assertEqual(
  chartBottom,
  34 + CARD_DOCK_CHART_READY_CLEARANCE + CARD_DOCK_GAP_ABOVE_CHROME,
  "chart tab sits above READY with the home-indicator inset",
);
assert(
  chartBottom > CARD_DOCK_CHART_READY_CLEARANCE,
  "chart offset clears the READY stack",
);

const chartDevBottom = cardDockBottomOffset({
  surface: "chart",
  bottomInset: 34,
  gamePhase: "chart",
  reserveDevControls: true,
});
assertEqual(
  chartDevBottom,
  chartBottom + CARD_DOCK_CHART_DEV_CLEARANCE,
  "host DEV MODE adds extra chart clearance",
);

const sitOutBottom = cardDockBottomOffset({
  surface: "chart",
  bottomInset: 0,
  gamePhase: "wheel",
});
assertEqual(
  sitOutBottom,
  CARD_DOCK_CHART_SIT_OUT_CLEARANCE + CARD_DOCK_GAP_ABOVE_CHROME,
  "wheel / sit-out chart uses the sit-out banner clearance",
);

const gameBottom = cardDockBottomOffset({
  surface: "game",
  bottomInset: 34,
  gamePhase: "resolution",
});
assertEqual(
  gameBottom,
  CARD_DOCK_GAME_RESOLUTION_CLEARANCE + CARD_DOCK_GAP_ABOVE_CHROME,
  "game surface relies on SafeAreaView and clears NEXT ROUND",
);

assertEqual(cardDockAnimationMs(false), CARD_DOCK_SLIDE_MS, "motion slides the tray");
assertEqual(cardDockAnimationMs(null), CARD_DOCK_SLIDE_MS, "unknown reduce-motion still slides");
assertEqual(
  cardDockAnimationMs(true),
  CARD_DOCK_REDUCE_MOTION_MS,
  "Reduce Motion skips the slide duration",
);

assertEqual(cardDockSwipeOpens(-28), true, "left swipe opens");
assertEqual(cardDockSwipeOpens(-10), false, "short left swipe does not open");
assertEqual(cardDockSwipeCloses(28), true, "right swipe closes");
assertEqual(cardDockSwipeCloses(10), false, "short right swipe does not close");

let drawer = CARD_DOCK_DRAWER_INITIAL;
assertEqual(drawer.expanded, false, "drawer starts collapsed");
assertEqual(drawer.selectedCardIndex, null, "drawer starts with no selected card");

drawer = reduceCardDockDrawer(drawer, { type: "toggle" });
assertEqual(drawer.expanded, true, "toggle expands a collapsed drawer");

drawer = reduceCardDockDrawer(drawer, { type: "toggle" });
assertEqual(drawer.expanded, false, "toggle collapses an open drawer");

drawer = reduceCardDockDrawer(drawer, { type: "open" });
assertEqual(drawer.expanded, true, "open expands the drawer");

drawer = reduceCardDockDrawer(drawer, { type: "outside" });
assertEqual(drawer.expanded, false, "outside tap dismisses the drawer");

drawer = reduceCardDockDrawer(drawer, { type: "open" });
drawer = reduceCardDockDrawer(drawer, { type: "collapse" });
assertEqual(drawer.expanded, false, "collapse handle closes the drawer");

drawer = reduceCardDockDrawer(drawer, { type: "open" });
drawer = reduceCardDockDrawer(drawer, { type: "cardPress", index: 1 });
assertEqual(drawer.expanded, false, "card press closes the drawer");
assertEqual(drawer.selectedCardIndex, 1, "card press records the chosen index");

drawer = reduceCardDockDrawer(drawer, { type: "closeDetail" });
assertEqual(drawer.selectedCardIndex, null, "closing the detail modal clears the selection");
assertEqual(drawer.expanded, false, "closing the detail modal leaves the drawer collapsed");

drawer = reduceCardDockDrawer(
  { expanded: true, selectedCardIndex: 0 },
  { type: "hide" },
);
assertEqual(drawer.expanded, false, "hiding the dock collapses the drawer");

const cardDockSource = readRepo("components/CardDock.tsx");
const chartSource = readRepo("app/chart.tsx");
const gameSource = readRepo("app/game.tsx");

assert(cardDockSource.includes("cardDockIsVisible"), "CardDock uses shared visibility");
assert(cardDockSource.includes("cardDockCountLabel"), "CardDock uses shared count copy");
assert(cardDockSource.includes("cardDockThemeTokens"), "CardDock uses shared theme tokens");
assert(cardDockSource.includes("reduceCardDockDrawer"), "CardDock uses the drawer reducer");
assert(cardDockSource.includes("YOUR CARDS"), "expanded tray titles YOUR CARDS");
assert(cardDockSource.includes("lobby.theme") || cardDockSource.includes("theme,"), "CardDock reads lobby.theme");
assert(cardDockSource.includes("useSafeAreaInsets"), "CardDock reads safe-area insets");
assert(cardDockSource.includes("useReduceMotion"), "CardDock respects Reduce Motion");
assert(cardDockSource.includes("HAND OVERFLOW"), "overflow discard modal stays in CardDock");
assert(cardDockSource.includes('title="ACTIVATE"'), "detail modal still offers ACTIVATE");
assert(cardDockSource.includes('title="CLOSE"'), "detail modal still offers CLOSE");
assert(cardDockSource.includes("WILD CARD SELECTION"), "Wild Card picker stays intact");
assert(cardDockSource.includes("SHIELD ACTIVATED"), "Shield picker stays intact");
assert(!cardDockSource.includes("bottom: 140"), "old centered dock offset is gone");
assert(!cardDockSource.includes("dockContainer"), "old centered dock style is gone");
assert(chartSource.includes('surface="chart"'), "chart mounts the chart pull tab");
assert(gameSource.includes('surface="game"'), "game mounts the game pull tab");
assert(
  chartSource.includes("reserveDevControls"),
  "chart reserves DEV MODE clearance for the host tab",
);

console.log("utils/cardDockDrawer.test.ts passed");
