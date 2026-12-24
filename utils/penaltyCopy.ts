/**
 * Resolution and Shield copy for Online, Drinking, and Party Mode.
 * Online matches never use alcohol wording. Drinking Mode keeps drink copy
 * and beer art. Party Mode uses Sips copy and hides alcohol art/audio.
 * The `drinks_taken` stats field is unchanged.
 */

export type PenaltyGameMode = "party" | "drinking" | null;

export const ONLINE_STATS_PENALTY_LABEL = "PENALTIES";

type PenaltyCopyKind = "online" | "drinking" | "party";

export function usesOnlinePenaltyCopy(matchKind: string | null | undefined): boolean {
  return matchKind === "online";
}

function penaltyCopyKind(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): PenaltyCopyKind {
  if (usesOnlinePenaltyCopy(matchKind)) return "online";
  if (gameMode === "drinking") return "drinking";
  return "party";
}

export function resolutionHeadline(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") return "PENALTY!";
  if (kind === "drinking") return "DRINK UP!";
  return "SIP UP!";
}

export function stackedPenaltyLabel(
  count: number,
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") return `${count}X PENALTY`;
  if (kind === "drinking") return `${count}X DRINKS PENALTY`;
  return count === 1 ? "TAKE 1 SIP OF WATER!" : `TAKE ${count} SIPS OF WATER!`;
}

/** "SIP" / "3X SIPS" in Party Mode; "DRINK" / "3X DRINKS" in Drinking Mode; "PENALTY" / "3X PENALTY" online. */
export function passPenaltyPhrase(
  count: number,
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") {
    return count > 1 ? `${count}X PENALTY` : "PENALTY";
  }
  if (kind === "drinking") {
    return count > 1 ? `${count}X DRINKS` : "DRINK";
  }
  return count > 1 ? `${count}X SIPS` : "SIP";
}

export function shieldTargetPrompt(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") return "Select a player to receive your penalty:";
  if (kind === "drinking") return "Select a player to receive your drink penalty:";
  return "Select a player to receive your sip penalty:";
}

export function shieldUnavailableReason(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") return "Only playable when receiving a penalty";
  if (kind === "drinking") return "Only playable when receiving a drink penalty";
  return "Only playable when receiving a sip penalty";
}

export function shieldCardDescription(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") return "NEGATE YOUR PENALTY AND PASS IT TO ANOTHER PLAYER";
  if (kind === "drinking") {
    return "NEGATE YOUR DRINK PENALTY AND PASS IT TO ANOTHER PLAYER";
  }
  return "NEGATE YOUR SIP PENALTY AND PASS IT TO ANOTHER PLAYER";
}

export function shieldActivationHint(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): string {
  const kind = penaltyCopyKind(matchKind, gameMode);
  if (kind === "online") return "Activate when receiving a penalty.";
  if (kind === "drinking") return "Activate when receiving a drink penalty.";
  return "Activate when receiving a sip penalty.";
}

export function showsAlcoholPenaltyArt(
  matchKind: string | null | undefined,
  gameMode: PenaltyGameMode | string | undefined,
): boolean {
  return penaltyCopyKind(matchKind, gameMode) === "drinking";
}
