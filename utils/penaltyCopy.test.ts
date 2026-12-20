import {
  ONLINE_STATS_PENALTY_LABEL,
  passPenaltyPhrase,
  resolutionHeadline,
  shieldActivationHint,
  shieldCardDescription,
  shieldTargetPrompt,
  shieldUnavailableReason,
  showsAlcoholPenaltyArt,
  stackedPenaltyLabel,
  usesOnlinePenaltyCopy,
} from "./penaltyCopy";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

/** Online Mode Guideline 1.4.3 copy. Run with `npx tsx utils/penaltyCopy.test.ts`. */
export function runPenaltyCopyTests(): void {
  assertEqual(usesOnlinePenaltyCopy("online"), true, "online uses penalty copy");
  assertEqual(usesOnlinePenaltyCopy("party"), false, "party keeps drink copy");
  assertEqual(usesOnlinePenaltyCopy(null), false, "unset match kind keeps drink copy");

  assertEqual(resolutionHeadline("online"), "PENALTY!", "online resolution headline");
  assertEqual(resolutionHeadline("party"), "DRINK UP!", "party resolution headline stays");

  assertEqual(stackedPenaltyLabel(3, "online"), "3X PENALTY", "online stacked penalty");
  assertEqual(stackedPenaltyLabel(3, "party"), "3X DRINKS PENALTY", "party stacked drinks");

  assertEqual(passPenaltyPhrase(1, "online"), "PENALTY", "online single pass");
  assertEqual(passPenaltyPhrase(3, "online"), "3X PENALTY", "online stacked pass");
  assertEqual(passPenaltyPhrase(1, "party"), "DRINK", "party single pass");
  assertEqual(passPenaltyPhrase(3, "party"), "3X DRINKS", "party stacked pass");

  assertEqual(
    shieldTargetPrompt("online"),
    "Select a player to receive your penalty:",
    "online shield prompt",
  );
  assertEqual(
    shieldUnavailableReason("online"),
    "Only playable when receiving a penalty",
    "online shield lock reason",
  );
  assertEqual(
    shieldCardDescription("online"),
    "NEGATE YOUR PENALTY AND PASS IT TO ANOTHER PLAYER",
    "online shield description",
  );
  assertEqual(
    shieldActivationHint("online"),
    "Activate when receiving a penalty.",
    "online shield hint",
  );
  assertEqual(
    shieldCardDescription("party").includes("DRINK"),
    true,
    "party shield description still mentions drink",
  );

  assertEqual(showsAlcoholPenaltyArt("online"), false, "online hides beer art and sound");
  assertEqual(showsAlcoholPenaltyArt("party"), true, "party keeps beer art and sound");
  assertEqual(ONLINE_STATS_PENALTY_LABEL, "PENALTIES", "online stats label is penalties");
}

runPenaltyCopyTests();
