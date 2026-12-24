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

function assertNoAlcoholCopy(value: string, label: string): void {
  const upper = value.toUpperCase();
  if (upper.includes("DRINK") || upper.includes("BEER") || upper.includes("SOBER")) {
    throw new Error(`${label}: party copy still has alcohol wording: ${value}`);
  }
}

/** Party, Drinking, and Online penalty copy. Run with `npx tsx utils/penaltyCopy.test.ts`. */
export function runPenaltyCopyTests(): void {
  assertEqual(usesOnlinePenaltyCopy("online"), true, "online uses penalty copy");
  assertEqual(usesOnlinePenaltyCopy("party"), false, "local party match is not online");
  assertEqual(usesOnlinePenaltyCopy(null), false, "unset match kind is not online");

  // Party Mode — Sips copy, no alcohol art
  assertEqual(resolutionHeadline("party", "party"), "SIP UP!", "party resolution headline");
  assertEqual(
    stackedPenaltyLabel(1, "party", "party"),
    "TAKE 1 SIP OF WATER!",
    "party stacked sip singular",
  );
  assertEqual(
    stackedPenaltyLabel(3, "party", "party"),
    "TAKE 3 SIPS OF WATER!",
    "party stacked sips plural",
  );
  assertEqual(passPenaltyPhrase(1, "party", "party"), "SIP", "party single pass");
  assertEqual(passPenaltyPhrase(3, "party", "party"), "3X SIPS", "party stacked pass");
  assertEqual(
    shieldTargetPrompt("party", "party"),
    "Select a player to receive your sip penalty:",
    "party shield prompt",
  );
  assertEqual(
    shieldUnavailableReason("party", "party"),
    "Only playable when receiving a sip penalty",
    "party shield lock reason",
  );
  assertEqual(
    shieldCardDescription("party", "party"),
    "NEGATE YOUR SIP PENALTY AND PASS IT TO ANOTHER PLAYER",
    "party shield description",
  );
  assertEqual(
    shieldActivationHint("party", "party"),
    "Activate when receiving a sip penalty.",
    "party shield hint",
  );
  assertEqual(
    showsAlcoholPenaltyArt("party", "party"),
    false,
    "party hides beer art and sound",
  );
  assertNoAlcoholCopy(resolutionHeadline("party", "party"), "party headline");
  assertNoAlcoholCopy(stackedPenaltyLabel(1, "party", "party"), "party stacked 1");
  assertNoAlcoholCopy(stackedPenaltyLabel(3, "party", "party"), "party stacked 3");
  assertNoAlcoholCopy(passPenaltyPhrase(1, "party", "party"), "party pass 1");
  assertNoAlcoholCopy(passPenaltyPhrase(3, "party", "party"), "party pass 3");
  assertNoAlcoholCopy(shieldTargetPrompt("party", "party"), "party shield prompt");
  assertNoAlcoholCopy(shieldUnavailableReason("party", "party"), "party shield lock");
  assertNoAlcoholCopy(shieldCardDescription("party", "party"), "party shield description");
  assertNoAlcoholCopy(shieldActivationHint("party", "party"), "party shield hint");

  // Unset gameMode is treated as Party Mode so match UI stays alcohol-free.
  assertEqual(resolutionHeadline("party", null), "SIP UP!", "null gameMode uses sips headline");
  assertEqual(
    showsAlcoholPenaltyArt("party", null),
    false,
    "null gameMode hides beer art and sound",
  );

  // Drinking Mode — existing drink copy and beer art
  assertEqual(
    resolutionHeadline("party", "drinking"),
    "DRINK UP!",
    "drinking resolution headline",
  );
  assertEqual(
    stackedPenaltyLabel(3, "party", "drinking"),
    "3X DRINKS PENALTY",
    "drinking stacked drinks",
  );
  assertEqual(passPenaltyPhrase(1, "party", "drinking"), "DRINK", "drinking single pass");
  assertEqual(passPenaltyPhrase(3, "party", "drinking"), "3X DRINKS", "drinking stacked pass");
  assertEqual(
    shieldTargetPrompt("party", "drinking"),
    "Select a player to receive your drink penalty:",
    "drinking shield prompt",
  );
  assertEqual(
    shieldUnavailableReason("party", "drinking"),
    "Only playable when receiving a drink penalty",
    "drinking shield lock reason",
  );
  assertEqual(
    shieldCardDescription("party", "drinking"),
    "NEGATE YOUR DRINK PENALTY AND PASS IT TO ANOTHER PLAYER",
    "drinking shield description",
  );
  assertEqual(
    shieldActivationHint("party", "drinking"),
    "Activate when receiving a drink penalty.",
    "drinking shield hint",
  );
  assertEqual(
    showsAlcoholPenaltyArt("party", "drinking"),
    true,
    "drinking keeps beer art and sound",
  );

  // Online Mode — penalty copy regardless of gameMode
  for (const gameMode of ["party", "drinking", null] as const) {
    assertEqual(
      resolutionHeadline("online", gameMode),
      "PENALTY!",
      `online resolution headline (${String(gameMode)})`,
    );
    assertEqual(
      stackedPenaltyLabel(3, "online", gameMode),
      "3X PENALTY",
      `online stacked penalty (${String(gameMode)})`,
    );
    assertEqual(
      passPenaltyPhrase(1, "online", gameMode),
      "PENALTY",
      `online single pass (${String(gameMode)})`,
    );
    assertEqual(
      passPenaltyPhrase(3, "online", gameMode),
      "3X PENALTY",
      `online stacked pass (${String(gameMode)})`,
    );
    assertEqual(
      shieldTargetPrompt("online", gameMode),
      "Select a player to receive your penalty:",
      `online shield prompt (${String(gameMode)})`,
    );
    assertEqual(
      shieldUnavailableReason("online", gameMode),
      "Only playable when receiving a penalty",
      `online shield lock reason (${String(gameMode)})`,
    );
    assertEqual(
      shieldCardDescription("online", gameMode),
      "NEGATE YOUR PENALTY AND PASS IT TO ANOTHER PLAYER",
      `online shield description (${String(gameMode)})`,
    );
    assertEqual(
      shieldActivationHint("online", gameMode),
      "Activate when receiving a penalty.",
      `online shield hint (${String(gameMode)})`,
    );
    assertEqual(
      showsAlcoholPenaltyArt("online", gameMode),
      false,
      `online hides beer art and sound (${String(gameMode)})`,
    );
  }

  assertEqual(ONLINE_STATS_PENALTY_LABEL, "PENALTIES", "online stats label is penalties");
}

runPenaltyCopyTests();
