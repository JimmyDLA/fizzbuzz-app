/**
 * Resolution and Shield copy for Online Mode.
 * Online matches never use alcohol wording. Party and Drinking Mode keep
 * the existing drink copy. The `drinks_taken` stats field is unchanged.
 */

export const ONLINE_STATS_PENALTY_LABEL = "PENALTIES";

export function usesOnlinePenaltyCopy(matchKind: string | null | undefined): boolean {
  return matchKind === "online";
}

export function resolutionHeadline(matchKind: string | null | undefined): string {
  return usesOnlinePenaltyCopy(matchKind) ? "PENALTY!" : "DRINK UP!";
}

export function stackedPenaltyLabel(
  count: number,
  matchKind: string | null | undefined,
): string {
  return usesOnlinePenaltyCopy(matchKind) ? `${count}X PENALTY` : `${count}X DRINKS PENALTY`;
}

/** "DRINK" / "3X DRINKS" in party play; "PENALTY" / "3X PENALTY" online. */
export function passPenaltyPhrase(
  count: number,
  matchKind: string | null | undefined,
): string {
  if (usesOnlinePenaltyCopy(matchKind)) {
    return count > 1 ? `${count}X PENALTY` : "PENALTY";
  }
  return count > 1 ? `${count}X DRINKS` : "DRINK";
}

export function shieldTargetPrompt(matchKind: string | null | undefined): string {
  return usesOnlinePenaltyCopy(matchKind)
    ? "Select a player to receive your penalty:"
    : "Select a player to receive your drink penalty:";
}

export function shieldUnavailableReason(matchKind: string | null | undefined): string {
  return usesOnlinePenaltyCopy(matchKind)
    ? "Only playable when receiving a penalty"
    : "Only playable when receiving a drink penalty";
}

export function shieldCardDescription(matchKind: string | null | undefined): string {
  return usesOnlinePenaltyCopy(matchKind)
    ? "NEGATE YOUR PENALTY AND PASS IT TO ANOTHER PLAYER"
    : "NEGATE YOUR DRINK PENALTY AND PASS IT TO ANOTHER PLAYER";
}

export function shieldActivationHint(matchKind: string | null | undefined): string {
  return usesOnlinePenaltyCopy(matchKind)
    ? "Activate when receiving a penalty."
    : "Activate when receiving a drink penalty.";
}

export function showsAlcoholPenaltyArt(matchKind: string | null | undefined): boolean {
  return !usesOnlinePenaltyCopy(matchKind);
}
