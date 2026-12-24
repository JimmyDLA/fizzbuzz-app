/**
 * Specialty Card pull-tab drawer: visibility, count copy, theme tokens,
 * layout clearance, and collapsed/expanded transitions.
 *
 * CardDock renders these values so the right-edge tab stays off the
 * Game Chart READY stack and the resolution NEXT ROUND button.
 */

import { chromeTokens, type ColorTheme } from "./modeSelect";

export const CARD_DOCK_HAND_CAP = 2;

export const CARD_DOCK_VISIBLE_PHASES = ["chart", "wheel", "resolution"] as const;

export type CardDockVisiblePhase = (typeof CARD_DOCK_VISIBLE_PHASES)[number];

export type CardDockSurface = "chart" | "game";

export const CARD_DOCK_TAB_WIDTH = 58;
export const CARD_DOCK_TAB_HEIGHT = 86;
export const CARD_DOCK_TAB_RADIUS = 16;
export const CARD_DOCK_BORDER_WIDTH = 3;
export const CARD_DOCK_SHADOW_OFFSET = 4;
export const CARD_DOCK_HANDLE_WIDTH = 32;
export const CARD_DOCK_TRAY_RADIUS = 16;
export const CARD_DOCK_TRAY_MAX_WIDTH = 336;
export const CARD_DOCK_TRAY_MIN_WIDTH = 248;
export const CARD_DOCK_SCREEN_GUTTER = 12;
export const CARD_DOCK_GAP_ABOVE_CHROME = 12;
export const CARD_DOCK_Z_INDEX = 10000;
export const CARD_DOCK_SLIDE_MS = 220;
export const CARD_DOCK_REDUCE_MOTION_MS = 0;
export const CARD_DOCK_SWIPE_DISTANCE = 28;

export const CARD_DOCK_LOCKED_OPACITY = 0.45;
export const CARD_DOCK_UNPLAYABLE_OPACITY = 0.6;
export const CARD_DOCK_PLAYABLE_OPACITY = 1;

/** Chart READY stack: pt-4 + READY pill + READY TO SPIN (lg) + pb-10. */
export const CARD_DOCK_CHART_READY_CLEARANCE = 196;

/** Extra chart room when the host DEV MODE control sits under READY TO SPIN. */
export const CARD_DOCK_CHART_DEV_CLEARANCE = 56;

/** Sit-out banner on chart during wheel / playing / resolution. */
export const CARD_DOCK_CHART_SIT_OUT_CLEARANCE = 188;

/** Game resolution NEXT ROUND stack inside SafeAreaView (pb-8 + lg button). */
export const CARD_DOCK_GAME_RESOLUTION_CLEARANCE = 128;

export const CARD_DOCK_YELLOW = "#FACC15";
export const CARD_DOCK_YELLOW_SOFT = "#FDE047";
export const CARD_DOCK_CREAM = "#FFFBEB";
export const CARD_DOCK_CREAM_DEEP = "#FEF3C7";

export type CardDockDrawerModel = {
  expanded: boolean;
  selectedCardIndex: number | null;
};

export type CardDockDrawerEvent =
  | { type: "toggle" }
  | { type: "open" }
  | { type: "collapse" }
  | { type: "outside" }
  | { type: "cardPress"; index: number }
  | { type: "closeDetail" }
  | { type: "hide" };

export type CardDockThemeTokens = {
  theme: ColorTheme;
  isDark: boolean;
  tabFill: string;
  tabInk: string;
  grip: string;
  handleFill: string;
  handleInk: string;
  trayFill: string;
  trayInk: string;
  headerInk: string;
  badgeFill: string;
  badgeInk: string;
  border: string;
  shadow: string;
  cardInk: string;
  pulseDot: string;
};

export const CARD_DOCK_DRAWER_INITIAL: CardDockDrawerModel = {
  expanded: false,
  selectedCardIndex: null,
};

export function cardDockIsVisible(
  cardCount: number,
  gamePhase: string | undefined,
): boolean {
  if (!Number.isFinite(cardCount) || cardCount <= 0) return false;
  return (
    gamePhase === "chart" ||
    gamePhase === "wheel" ||
    gamePhase === "resolution"
  );
}

export function cardDockCountLabel(count: number): string {
  const n =
    typeof count === "number" && Number.isFinite(count)
      ? Math.max(0, Math.floor(count))
      : 0;
  return `${n}/${CARD_DOCK_HAND_CAP}`;
}

export function cardDockChipOpacity(locked: boolean, playable: boolean): number {
  if (locked) return CARD_DOCK_LOCKED_OPACITY;
  if (!playable) return CARD_DOCK_UNPLAYABLE_OPACITY;
  return CARD_DOCK_PLAYABLE_OPACITY;
}

export function cardDockThemeTokens(theme: ColorTheme): CardDockThemeTokens {
  const chrome = chromeTokens(theme);
  if (theme === "dark") {
    return {
      theme,
      isDark: true,
      tabFill: CARD_DOCK_YELLOW,
      tabInk: "#111111",
      grip: "#111111",
      handleFill: CARD_DOCK_YELLOW,
      handleInk: "#111111",
      trayFill: "#18181b",
      trayInk: "#ffffff",
      headerInk: "#ffffff",
      badgeFill: "#09090b",
      badgeInk: CARD_DOCK_YELLOW_SOFT,
      border: chrome.borderColor,
      shadow: "#ffffff",
      cardInk: "#111111",
      pulseDot: "#ffffff",
    };
  }
  return {
    theme,
    isDark: false,
    tabFill: CARD_DOCK_YELLOW,
    tabInk: "#111111",
    grip: "#111111",
    handleFill: CARD_DOCK_YELLOW,
    handleInk: "#111111",
    trayFill: CARD_DOCK_CREAM,
    trayInk: "#111111",
    headerInk: "#111111",
    badgeFill: "#111111",
    badgeInk: CARD_DOCK_YELLOW_SOFT,
    border: chrome.borderColor,
    shadow: "#000000",
    cardInk: "#111111",
    pulseDot: "#ffffff",
  };
}

export function cardDockTrayWidth(screenWidth: number): number {
  const width =
    typeof screenWidth === "number" && Number.isFinite(screenWidth)
      ? screenWidth
      : 375;
  const available = Math.max(0, width - CARD_DOCK_SCREEN_GUTTER);
  return Math.max(
    Math.min(CARD_DOCK_TRAY_MIN_WIDTH, available),
    Math.min(CARD_DOCK_TRAY_MAX_WIDTH, available),
  );
}

export function cardDockBottomOffset(input: {
  surface: CardDockSurface;
  bottomInset: number;
  gamePhase?: string;
  reserveDevControls?: boolean;
}): number {
  const inset =
    typeof input.bottomInset === "number" && Number.isFinite(input.bottomInset)
      ? Math.max(0, input.bottomInset)
      : 0;

  if (input.surface === "game") {
    // Game CardDock sits inside SafeAreaView, so the home indicator is already padded.
    return CARD_DOCK_GAME_RESOLUTION_CLEARANCE + CARD_DOCK_GAP_ABOVE_CHROME;
  }

  const sitOut =
    input.gamePhase != null &&
    input.gamePhase !== "chart" &&
    input.gamePhase !== "lobby";
  const chrome = sitOut
    ? CARD_DOCK_CHART_SIT_OUT_CLEARANCE
    : CARD_DOCK_CHART_READY_CLEARANCE +
      (input.reserveDevControls ? CARD_DOCK_CHART_DEV_CLEARANCE : 0);

  return inset + chrome + CARD_DOCK_GAP_ABOVE_CHROME;
}

export function cardDockAnimationMs(reduceMotion: boolean | null): number {
  return reduceMotion ? CARD_DOCK_REDUCE_MOTION_MS : CARD_DOCK_SLIDE_MS;
}

export function reduceCardDockDrawer(
  state: CardDockDrawerModel,
  event: CardDockDrawerEvent,
): CardDockDrawerModel {
  switch (event.type) {
    case "toggle":
      return {
        expanded: !state.expanded,
        selectedCardIndex: state.selectedCardIndex,
      };
    case "open":
      return { expanded: true, selectedCardIndex: state.selectedCardIndex };
    case "collapse":
    case "outside":
    case "hide":
      return { expanded: false, selectedCardIndex: state.selectedCardIndex };
    case "cardPress":
      return {
        expanded: false,
        selectedCardIndex:
          Number.isInteger(event.index) && event.index >= 0 ? event.index : null,
      };
    case "closeDetail":
      return { expanded: state.expanded, selectedCardIndex: null };
    default:
      return state;
  }
}

export function cardDockSwipeOpens(dx: number): boolean {
  return dx <= -CARD_DOCK_SWIPE_DISTANCE;
}

export function cardDockSwipeCloses(dx: number): boolean {
  return dx >= CARD_DOCK_SWIPE_DISTANCE;
}
