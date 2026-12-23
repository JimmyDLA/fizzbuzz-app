/**
 * Single-player / online screens and sheets must read the shared lobby.theme
 * store (via PartyScreen, chromeTokens, or useHubTheme) instead of painting
 * light-only cream/white surfaces.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

const repoRoot = process.cwd();

function read(rel: string): string {
  return readFileSync(join(repoRoot, rel), "utf8");
}

const PARTY_SCREENS = [
  "app/single/index.tsx",
  "app/single/login.tsx",
  "app/single/signup.tsx",
  "app/single/forgot-password.tsx",
  "app/single/reset-password.tsx",
];

const HUB_SCREENS = [
  "app/single/home.tsx",
  "app/single/matchmaking.tsx",
  "app/single/practice.tsx",
  "app/single/match-ended.tsx",
  "app/single/kicked.tsx",
  "app/single/removed.tsx",
];

const HUB_COMPONENTS = [
  "components/online-hub/HubBackdrop.tsx",
  "components/online-hub/HubSheet.tsx",
  "components/online-hub/HubTopBar.tsx",
  "components/online-hub/MatchmakingTopBar.tsx",
  "components/online-hub/chrome.tsx",
  "components/online-hub/AddFriendSheet.tsx",
  "components/online-hub/DisplayNameForm.tsx",
  "components/online-hub/DisplayNameOnboardingModal.tsx",
  "components/online-hub/FriendDetailSheet.tsx",
  "components/online-hub/FriendRow.tsx",
  "components/online-hub/FriendsCard.tsx",
  "components/online-hub/InitialAvatar.tsx",
  "components/online-hub/LowCountPrompt.tsx",
  "components/online-hub/MatchmakeButton.tsx",
  "components/online-hub/MatchmakingPlayerCard.tsx",
  "components/online-hub/MatchmakingStatusCard.tsx",
  "components/online-hub/OnlineExitScreen.tsx",
  "components/online-hub/OnlinePlayerCount.tsx",
  "components/online-hub/OnlineToast.tsx",
  "components/online-hub/PlayerCard.tsx",
  "components/online-hub/PresencePill.tsx",
  "components/online-hub/ProfileSheet.tsx",
  "components/online-hub/ReconnectingBanner.tsx",
  "components/online-hub/StatsGrid.tsx",
  "components/moderation/PlayerModerationActions.tsx",
  "components/moderation/ReportPlayerSheet.tsx",
  "components/DeleteAccountSheet.tsx",
  "components/PartyScreen.tsx",
  "components/RetroField.tsx",
  "components/RetroButton.tsx",
  "hooks/useHubTheme.ts",
];

const LIGHT_ONLY_SURFACE =
  /backgroundColor:\s*["']#(?:ffffff|fffbeb|FFFFFF)["']|className=["'][^"']*bg-amber-50|HUB_CREAM/;

for (const file of PARTY_SCREENS) {
  const source = read(file);
  assert(source.includes("PartyScreen"), `${file} uses PartyScreen chrome`);
}

assert(read("app/single/_layout.tsx").includes("Stack"), "single layout stays a stack");

for (const file of HUB_SCREENS) {
  const source = read(file);
  const usesHub =
    source.includes("useHubTheme") ||
    source.includes("HubBackdrop") ||
    source.includes("OnlineExitScreen");
  assert(usesHub, `${file} uses hub theme chrome`);
  assert(!source.includes("bg-amber-50"), `${file} does not hardcode the light cream fill`);
}

assert(read("app/single/home.tsx").includes("useHubTheme"), "home reads lobby.theme through useHubTheme");
assert(read("app/single/matchmaking.tsx").includes("useHubTheme"), "matchmaking reads lobby.theme");
assert(read("app/single/practice.tsx").includes("useHubTheme"), "practice reads lobby.theme");
assert(read("hooks/useHubTheme.ts").includes("state.lobby.theme"), "useHubTheme reads the Settings theme store");
assert(read("hooks/useHubTheme.ts").includes("hubThemeTokens"), "useHubTheme maps store theme through hub tokens");
assert(read("utils/hubTheme.ts").includes("chromeTokens"), "hub tokens reuse Mode Select chromeTokens");
assert(read("components/PartyScreen.tsx").includes("state.lobby.theme"), "PartyScreen still reads lobby.theme");
assert(read("components/PartyScreen.tsx").includes("chromeTokens"), "PartyScreen still uses chromeTokens");
assert(read("components/AuthForm.tsx").includes("RetroField"), "AuthForm fields reuse RetroField theme wiring");
assert(read("components/RetroField.tsx").includes("state.lobby.theme"), "RetroField reads lobby.theme");
assert(read("components/RetroButton.tsx").includes("state.lobby.theme"), "RetroButton reads lobby.theme");

for (const file of HUB_COMPONENTS) {
  const source = read(file);
  const wired =
    source.includes("useHubTheme") ||
    source.includes("lobby.theme") ||
    source.includes("chromeTokens") ||
    source.includes("hubThemeTokens");
  assert(wired, `${file} is wired to the shared theme store or tokens`);
}

const auditedUi = [
  ...PARTY_SCREENS,
  ...HUB_SCREENS,
  ...HUB_COMPONENTS.filter((file) => file.startsWith("components/") || file.startsWith("app/")),
];

for (const file of auditedUi) {
  const source = read(file);
  if (file === "components/online-hub/chrome.tsx") {
    assert(source.includes("useHubTheme"), "HardShadow reads hub theme for the shadow color");
    continue;
  }
  if (PARTY_SCREENS.includes(file) || file === "components/AuthForm.tsx" || file === "components/PartyScreen.tsx") {
    continue;
  }
  assert(
    !LIGHT_ONLY_SURFACE.test(source),
    `${file} still paints a hardcoded light-only surface`,
  );
}

const singleDir = join(repoRoot, "app/single");
const singleFiles = readdirSync(singleDir).filter((name) => name.endsWith(".tsx")).sort();
assert(
  singleFiles.join(",") ===
    [
      "_layout.tsx",
      "forgot-password.tsx",
      "home.tsx",
      "index.tsx",
      "kicked.tsx",
      "login.tsx",
      "match-ended.tsx",
      "matchmaking.tsx",
      "practice.tsx",
      "removed.tsx",
      "reset-password.tsx",
      "signup.tsx",
    ].join(","),
  `unexpected app/single files: ${singleFiles.join(", ")}`,
);

console.log("singlePlayerDarkMode.test.ts passed");
