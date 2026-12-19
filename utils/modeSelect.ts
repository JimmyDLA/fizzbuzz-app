/**
 * Mode Select and Multiplayer view models.
 * Screens render these values so the tests and the UI stay on the same copy.
 */

export const MODE_SELECT_ROUTE = "/" as const;
export const MULTIPLAYER_ROUTE = "/multiplayer" as const;
export const SINGLE_ROUTE = "/single" as const;
export const SINGLE_HOME_ROUTE = "/single/home" as const;

export const MODE_MULTIPLAYER_TITLE = "MULTIPLAYER";
export const MODE_MULTIPLAYER_SUBTITLE = "PLAY WITH FRIENDS · 2–12 PLAYERS";
export const MODE_SINGLE_TITLE = "SINGLE PLAYER";
export const MODE_SINGLE_SUBTITLE = "PLAY SOLO · QUICK MINI-GAMES";
export const MODE_DIVIDER = "— OR —";

export const MODE_MULTIPLAYER_A11Y =
  "Multiplayer, play with friends, 2 to 12 players";
export const MODE_SINGLE_A11Y = "Single player, play solo, quick mini-games";
export const BACK_TO_MODE_SELECT_A11Y = "Back to mode select";

export const HOST_GAME_TITLE = "HOST GAME";
export const JOIN_GAME_TITLE = "JOIN GAME";
export const MULTIPLAYER_PILL = "MULTIPLAYER";

/** Face 92pt, slot 96pt with the 4pt hard shadow. Black labels on both fills. */
export const MODE_BUTTON_METRICS = {
  faceHeight: 92,
  slotHeight: 96,
  radius: 20,
  borderWidth: 4,
  shadowOffset: 4,
  titleSize: 24,
  subtitleSize: 12,
  subtitleGap: 7,
  labelColor: "black",
} as const;

export const SLIDE_DURATION_MS = 220;
export const REDUCE_MOTION_FADE_MS = 150;

export type GameMode = "party" | "drinking" | null;
export type ColorTheme = "light" | "dark";

export type StackMotion = {
  animation: "slide_from_right" | "fade";
  animationDuration: number;
};

export function stackAnimation(reduceMotion: boolean | null): StackMotion {
  if (reduceMotion) {
    return { animation: "fade", animationDuration: REDUCE_MOTION_FADE_MS };
  }
  return { animation: "slide_from_right", animationDuration: SLIDE_DURATION_MS };
}

export function modeSelectPill(gameMode: GameMode): string {
  return gameMode === "drinking" ? "MINI DRINKING GAMES" : "MINI PARTY GAMES";
}

export function cardFillClass(gameMode: GameMode): "bg-pink-300" | "bg-cyan-300" {
  return gameMode === "drinking" ? "bg-pink-300" : "bg-cyan-300";
}

export function chromeTokens(theme: ColorTheme): {
  backgroundClass: "bg-zinc-950" | "bg-amber-50";
  borderColor: "#ffffff" | "#000000";
  shadowClass: "bg-white" | "bg-black";
  wordmarkClass: "text-white" | "text-black";
  wordmarkShadow: "#ec4899" | "#facc15";
} {
  if (theme === "dark") {
    return {
      backgroundClass: "bg-zinc-950",
      borderColor: "#ffffff",
      shadowClass: "bg-white",
      wordmarkClass: "text-white",
      wordmarkShadow: "#ec4899",
    };
  }
  return {
    backgroundClass: "bg-amber-50",
    borderColor: "#000000",
    shadowClass: "bg-black",
    wordmarkClass: "text-black",
    wordmarkShadow: "#facc15",
  };
}

export type ModeButtonModel = {
  title: string;
  subtitle: string;
  fillClass: "bg-emerald-400" | "bg-yellow-400";
  labelColor: "black";
  accessibilityLabel: string;
  route: typeof MULTIPLAYER_ROUTE | typeof SINGLE_ROUTE | typeof SINGLE_HOME_ROUTE;
};

/** Signed-in players skip the sign-in card and open Single Player Home. */
export function singlePlayerDestination(
  hasSession: boolean,
): typeof SINGLE_HOME_ROUTE | typeof SINGLE_ROUTE {
  return hasSession ? SINGLE_HOME_ROUTE : SINGLE_ROUTE;
}

export function modeSelectModel(input: {
  gameMode: GameMode;
  theme: ColorTheme;
  hasSession: boolean;
}): {
  route: typeof MODE_SELECT_ROUTE;
  showsBack: false;
  showsSettings: true;
  settingsIsHomeScreen: true;
  pill: string;
  cardFillClass: "bg-pink-300" | "bg-cyan-300";
  divider: string;
  buttons: [ModeButtonModel, ModeButtonModel];
  chrome: ReturnType<typeof chromeTokens>;
} {
  return {
    route: MODE_SELECT_ROUTE,
    showsBack: false,
    showsSettings: true,
    settingsIsHomeScreen: true,
    pill: modeSelectPill(input.gameMode),
    cardFillClass: cardFillClass(input.gameMode),
    divider: MODE_DIVIDER,
    buttons: [
      {
        title: MODE_MULTIPLAYER_TITLE,
        subtitle: MODE_MULTIPLAYER_SUBTITLE,
        fillClass: "bg-emerald-400",
        labelColor: "black",
        accessibilityLabel: MODE_MULTIPLAYER_A11Y,
        route: MULTIPLAYER_ROUTE,
      },
      {
        title: MODE_SINGLE_TITLE,
        subtitle: MODE_SINGLE_SUBTITLE,
        fillClass: "bg-yellow-400",
        labelColor: "black",
        accessibilityLabel: MODE_SINGLE_A11Y,
        route: singlePlayerDestination(input.hasSession),
      },
    ],
    chrome: chromeTokens(input.theme),
  };
}

export function multiplayerModel(input: { gameMode: GameMode; theme: ColorTheme }): {
  route: typeof MULTIPLAYER_ROUTE;
  showsBack: true;
  backAccessibilityLabel: string;
  backFallback: typeof MODE_SELECT_ROUTE;
  showsSettings: true;
  settingsIsHomeScreen: true;
  pill: typeof MULTIPLAYER_PILL;
  cardFillClass: "bg-pink-300" | "bg-cyan-300";
  divider: string;
  hostTitle: string;
  joinTitle: string;
  inCardBackReturnsTo: "host-join";
  topBackReturnsTo: typeof MODE_SELECT_ROUTE;
  chrome: ReturnType<typeof chromeTokens>;
} {
  return {
    route: MULTIPLAYER_ROUTE,
    showsBack: true,
    backAccessibilityLabel: BACK_TO_MODE_SELECT_A11Y,
    backFallback: MODE_SELECT_ROUTE,
    showsSettings: true,
    settingsIsHomeScreen: true,
    pill: MULTIPLAYER_PILL,
    cardFillClass: cardFillClass(input.gameMode),
    divider: MODE_DIVIDER,
    hostTitle: HOST_GAME_TITLE,
    joinTitle: JOIN_GAME_TITLE,
    inCardBackReturnsTo: "host-join",
    topBackReturnsTo: MODE_SELECT_ROUTE,
    chrome: chromeTokens(input.theme),
  };
}

/** Leaving a match replaces onto Mode Select. Leaving the lobby pops to Multiplayer. */
export function leaveGameRoute(): typeof MODE_SELECT_ROUTE {
  return MODE_SELECT_ROUTE;
}

export function leaveLobbyAction(): "back" {
  return "back";
}

export function backAction(
  canGoBack: boolean,
  fallback: string,
): { type: "back" } | { type: "replace"; href: string } {
  if (canGoBack) return { type: "back" };
  return { type: "replace", href: fallback };
}

/** Single Player Home always returns to Mode Select, even if Sign-In is still on the stack. */
export function screenBackAction(
  mode: "auto" | "replace",
  canGoBack: boolean,
  fallback: string,
): { type: "back" } | { type: "replace"; href: string } {
  if (mode === "replace") return { type: "replace", href: fallback };
  return backAction(canGoBack, fallback);
}
