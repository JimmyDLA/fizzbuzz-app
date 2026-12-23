/**
 * Single-player modal TextInputs must stay above the iOS keyboard.
 * Add Friend, Report Player, and Rename / Display Name all take typed input
 * inside a modal or bottom sheet.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

const repoRoot = process.cwd();

function source(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), "utf8");
}

const KEYBOARD_AVOIDING = /<KeyboardAvoidingView\b/;
const IOS_PADDING = /behavior=\{Platform\.OS === ["']ios["'] \? ["']padding["'] : ["']height["']\}/;
const PERSIST_TAPS = /keyboardShouldPersistTaps=["']handled["']/;
const FLEX_FILL = /style=\{\{\s*flex:\s*1/;

const hubSheet = source("components/online-hub/HubSheet.tsx");
assert(KEYBOARD_AVOIDING.test(hubSheet), "HubSheet wraps the overlay in KeyboardAvoidingView");
assert(IOS_PADDING.test(hubSheet), 'HubSheet uses iOS KeyboardAvoidingView behavior "padding"');
assert(FLEX_FILL.test(hubSheet), "HubSheet KeyboardAvoidingView fills the modal so the sheet can rise");
assert(PERSIST_TAPS.test(hubSheet), 'HubSheet ScrollView uses keyboardShouldPersistTaps="handled"');
assert(/maxHeight:\s*640/.test(hubSheet), "HubSheet keeps a maxHeight cap on the sheet body");
assert(/flexShrink:\s*1/.test(hubSheet), "HubSheet sheet body can shrink above the keyboard");

const addFriend = source("components/online-hub/AddFriendSheet.tsx");
assert(/from ["']\.\/HubSheet["']/.test(addFriend), "ADD FRIEND modal is a HubSheet");
assert(/SEARCH DISPLAY NAME/.test(addFriend), "ADD FRIEND modal has the search TextInput");
assert(/<TextInput\b/.test(addFriend), "ADD FRIEND modal contains a TextInput");

const reportPlayer = source("components/moderation/ReportPlayerSheet.tsx");
assert(/from ["']\.\.\/online-hub\/HubSheet["']/.test(reportPlayer), "Report player modal is a HubSheet");
assert(/<TextInput\b/.test(reportPlayer), "Report player modal contains a TextInput");

const profileSheet = source("components/online-hub/ProfileSheet.tsx");
assert(/from ["']\.\/HubSheet["']/.test(profileSheet), "Rename / Display Name sheet is a HubSheet");
assert(/DisplayNameForm/.test(profileSheet), "Profile sheet edits the display name");

const displayNameForm = source("components/online-hub/DisplayNameForm.tsx");
assert(/<TextInput\b/.test(displayNameForm), "Display Name form contains a TextInput");

const onboarding = source("components/online-hub/DisplayNameOnboardingModal.tsx");
assert(KEYBOARD_AVOIDING.test(onboarding), "Display Name onboarding modal uses KeyboardAvoidingView");
assert(IOS_PADDING.test(onboarding), 'Display Name onboarding uses iOS KeyboardAvoidingView behavior "padding"');
assert(PERSIST_TAPS.test(onboarding), 'Display Name onboarding uses keyboardShouldPersistTaps="handled"');
assert(/DisplayNameForm/.test(onboarding), "Display Name onboarding modal contains the name TextInput");

const deleteAccount = source("components/DeleteAccountSheet.tsx");
assert(/from ["']\.\/online-hub\/HubSheet["']/.test(deleteAccount), "Delete Account confirmation is a HubSheet");

console.log("utils/singleModalKeyboard.test.ts passed");
