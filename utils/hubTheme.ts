/**
 * Single-player / online hub colors. Light values match the original cream
 * comic-pop hub. Dark values follow Mode Select chromeTokens and Settings.
 */
import { chromeTokens, type ColorTheme } from "./modeSelect";

export const HUB_SURFACE_LIGHT = "#ffffff";
export const HUB_SHEET_LIGHT = "#fffbeb";
export const HUB_INK_LIGHT = "#000000";
export const HUB_OFFLINE_LIGHT = "#57534e";
export const HUB_PLACEHOLDER_LIGHT = "rgba(0,0,0,0.35)";
export const HUB_SECTION_ONLINE_LIGHT = "#fef3c7";
export const HUB_SECTION_OFFLINE_LIGHT = "#f5f5f4";
export const HUB_DISABLED_INPUT_LIGHT = "#f5f5f4";
export const HUB_HINT_LIGHT = "#57534e";
export const HUB_ERROR_LIGHT = "#991b1b";
export const HUB_DASHED_LIGHT = "rgba(0,0,0,0.35)";
export const HUB_MUTED_LIGHT = "rgba(0,0,0,0.6)";

export const HUB_BACKGROUND_DARK = "#09090b";
export const HUB_SURFACE_DARK = "#18181b";
export const HUB_INPUT_DARK = "#27272a";
export const HUB_INK_DARK = "#ffffff";
export const HUB_OFFLINE_DARK = "#a8a29e";
export const HUB_PLACEHOLDER_DARK = "rgba(255,255,255,0.4)";
export const HUB_SECTION_ONLINE_DARK = "#3f3f46";
export const HUB_SECTION_OFFLINE_DARK = "#27272a";
export const HUB_DISABLED_INPUT_DARK = "#3f3f46";
export const HUB_HINT_DARK = "#a8a29e";
export const HUB_ERROR_DARK = "#fca5a5";
export const HUB_DASHED_DARK = "rgba(255,255,255,0.35)";
export const HUB_MUTED_DARK = "rgba(255,255,255,0.7)";

export type HubThemeTokens = {
  theme: ColorTheme;
  isDark: boolean;
  chrome: ReturnType<typeof chromeTokens>;
  background: string;
  surface: string;
  sheet: string;
  input: string;
  inputDisabled: string;
  ink: string;
  inkClass: "text-white" | "text-black";
  onAccentInk: "#000000";
  onAccentInkClass: "text-black";
  mutedInk: string;
  placeholder: string;
  border: string;
  shadow: string;
  offlineInk: string;
  dashedBorder: string;
  sectionOnline: string;
  sectionOffline: string;
  errorInk: string;
  hintInk: string;
  dotsClass: "text-zinc-700" | "text-black";
  pillWrapClass: "border-white bg-zinc-800" | "border-black bg-black";
  pillTextClass: "text-white" | "text-yellow-400";
  whiteFill: string;
  whiteInk: string;
};

export function colorThemeFromStore(theme: string | null | undefined): ColorTheme {
  return theme === "dark" ? "dark" : "light";
}

export function hubThemeTokens(theme: ColorTheme): HubThemeTokens {
  const chrome = chromeTokens(theme);
  if (theme === "dark") {
    return {
      theme,
      isDark: true,
      chrome,
      background: HUB_BACKGROUND_DARK,
      surface: HUB_SURFACE_DARK,
      sheet: HUB_SURFACE_DARK,
      input: HUB_INPUT_DARK,
      inputDisabled: HUB_DISABLED_INPUT_DARK,
      ink: HUB_INK_DARK,
      inkClass: "text-white",
      onAccentInk: "#000000",
      onAccentInkClass: "text-black",
      mutedInk: HUB_MUTED_DARK,
      placeholder: HUB_PLACEHOLDER_DARK,
      border: chrome.borderColor,
      shadow: chrome.borderColor,
      offlineInk: HUB_OFFLINE_DARK,
      dashedBorder: HUB_DASHED_DARK,
      sectionOnline: HUB_SECTION_ONLINE_DARK,
      sectionOffline: HUB_SECTION_OFFLINE_DARK,
      errorInk: HUB_ERROR_DARK,
      hintInk: HUB_HINT_DARK,
      dotsClass: "text-zinc-700",
      pillWrapClass: "border-white bg-zinc-800",
      pillTextClass: "text-white",
      whiteFill: HUB_INPUT_DARK,
      whiteInk: HUB_INK_DARK,
    };
  }
  return {
    theme: "light",
    isDark: false,
    chrome,
    background: HUB_SHEET_LIGHT,
    surface: HUB_SURFACE_LIGHT,
    sheet: HUB_SHEET_LIGHT,
    input: HUB_SURFACE_LIGHT,
    inputDisabled: HUB_DISABLED_INPUT_LIGHT,
    ink: HUB_INK_LIGHT,
    inkClass: "text-black",
    onAccentInk: "#000000",
    onAccentInkClass: "text-black",
    mutedInk: HUB_MUTED_LIGHT,
    placeholder: HUB_PLACEHOLDER_LIGHT,
    border: chrome.borderColor,
    shadow: chrome.borderColor,
    offlineInk: HUB_OFFLINE_LIGHT,
    dashedBorder: HUB_DASHED_LIGHT,
    sectionOnline: HUB_SECTION_ONLINE_LIGHT,
    sectionOffline: HUB_SECTION_OFFLINE_LIGHT,
    errorInk: HUB_ERROR_LIGHT,
    hintInk: HUB_HINT_LIGHT,
    dotsClass: "text-black",
    pillWrapClass: "border-black bg-black",
    pillTextClass: "text-yellow-400",
    whiteFill: HUB_SURFACE_LIGHT,
    whiteInk: HUB_INK_LIGHT,
  };
}
