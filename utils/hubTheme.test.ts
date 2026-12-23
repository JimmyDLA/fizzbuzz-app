/**
 * Hub dark-mode tokens reuse Mode Select chromeTokens and keep light-mode
 * cream / white / black values unchanged.
 */
import { chromeTokens } from "./modeSelect";
import {
  HUB_BACKGROUND_DARK,
  HUB_INK_DARK,
  HUB_INK_LIGHT,
  HUB_PLACEHOLDER_DARK,
  HUB_PLACEHOLDER_LIGHT,
  HUB_SHEET_LIGHT,
  HUB_SURFACE_DARK,
  HUB_SURFACE_LIGHT,
  colorThemeFromStore,
  hubThemeTokens,
} from "./hubTheme";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

assertEqual(colorThemeFromStore("dark"), "dark", "store dark");
assertEqual(colorThemeFromStore("light"), "light", "store light");
assertEqual(colorThemeFromStore(undefined), "light", "missing theme stays light");
assertEqual(colorThemeFromStore(null), "light", "null theme stays light");

const light = hubThemeTokens("light");
const dark = hubThemeTokens("dark");
const lightChrome = chromeTokens("light");
const darkChrome = chromeTokens("dark");

assertEqual(light.isDark, false, "light isDark");
assertEqual(dark.isDark, true, "dark isDark");
assertEqual(light.chrome.backgroundClass, lightChrome.backgroundClass, "light hub uses Mode Select cream chrome");
assertEqual(dark.chrome.backgroundClass, darkChrome.backgroundClass, "dark hub uses Mode Select zinc chrome");
assertEqual(light.chrome.borderColor, "#000000", "light border matches chromeTokens");
assertEqual(dark.chrome.borderColor, "#ffffff", "dark border matches chromeTokens");
assertEqual(light.background, HUB_SHEET_LIGHT, "light backdrop stays cream");
assertEqual(dark.background, HUB_BACKGROUND_DARK, "dark backdrop is zinc-950");
assertEqual(light.surface, HUB_SURFACE_LIGHT, "light cards stay white");
assertEqual(dark.surface, HUB_SURFACE_DARK, "dark cards use zinc-900");
assertEqual(light.sheet, HUB_SHEET_LIGHT, "light sheets stay cream");
assertEqual(dark.sheet, HUB_SURFACE_DARK, "dark sheets use zinc-900");
assertEqual(light.ink, HUB_INK_LIGHT, "light ink stays black");
assertEqual(dark.ink, HUB_INK_DARK, "dark ink is white");
assertEqual(light.inkClass, "text-black", "light ink class");
assertEqual(dark.inkClass, "text-white", "dark ink class");
assertEqual(light.placeholder, HUB_PLACEHOLDER_LIGHT, "light placeholder");
assertEqual(dark.placeholder, HUB_PLACEHOLDER_DARK, "dark placeholder");
assertEqual(light.border, "#000000", "light hub border");
assertEqual(dark.border, "#ffffff", "dark hub border");
assertEqual(light.shadow, "#000000", "light hard shadow");
assertEqual(dark.shadow, "#ffffff", "dark hard shadow");
assertEqual(light.dotsClass, "text-black", "light memphis dots");
assertEqual(dark.dotsClass, "text-zinc-700", "dark memphis dots match PartyScreen");
assertEqual(light.pillWrapClass, "border-black bg-black", "light hub pill");
assertEqual(dark.pillWrapClass, "border-white bg-zinc-800", "dark hub pill matches PartyScreen");
assertEqual(light.onAccentInk, "#000000", "accent fills keep black labels in light mode");
assertEqual(dark.onAccentInk, "#000000", "accent fills keep black labels in dark mode");
assertEqual(light.whiteFill, "#ffffff", "light white controls stay white");
assertEqual(dark.whiteFill, "#27272a", "dark white controls become zinc-800");

console.log("hubTheme.test.ts passed");
