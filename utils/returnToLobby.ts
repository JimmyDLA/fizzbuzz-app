import { readEarnedRounds } from "./cardRound";
import type { PodiumEntry } from "./rounds";

/** Room message. No payload. The server drops it unless phase is `gameover`. */
export const RETURN_TO_LOBBY_MESSAGE = "return_to_lobby";

/**
 * An older server never registers the message, so the phase stays `gameover`.
 * Only the host's press waits this long, then leaves for Host & Join.
 */
export const RETURN_TO_LOBBY_FALLBACK_MS = 3000;

/**
 * After Game Over has been on screen this long without a host press,
 * a non-host may leave the room alone.
 */
export const NON_HOST_LEAVE_MS = 30000;

export const BACK_TO_LOBBY_LABEL = "BACK TO LOBBY";
export const RETURNING_LABEL = "RETURNING…";
export const WAITING_FOR_HOST_LABEL = "Waiting for host…";
export const LEAVE_LABEL = "LEAVE";
export const HOST_RETURN_HINT = "Sends everyone back to the lobby";
export const NON_HOST_WAIT_HINT = "Host sends everyone back to the lobby";

export type HomePressAction = "send" | "wait" | "leave";

export interface HomePressInput {
  /** False when Game Over already dropped the socket. */
  hasRoom: boolean;
  /** Server phase when the button is pressed. */
  phase: string;
  /** True after this client already sent `return_to_lobby` and is waiting. */
  pending: boolean;
  /** `players` entry for this client. Non-hosts cannot send or leave. */
  isHost: boolean;
}

/**
 * BACK TO LOBBY on Game Over. Only the host may send.
 * A live room sends `return_to_lobby` with no payload.
 * A second press while that send is in flight does nothing.
 * No room means the socket is already gone, so the host leaves for Host & Join.
 * A non-host press does nothing. Any other phase does nothing: the server
 * would drop the message, and leaving would drop a room that is still in play.
 */
export function decideHomePress(input: HomePressInput): HomePressAction {
  if (input.pending) return "wait";
  if (!input.isHost) return "wait";
  if (!input.hasRoom) return "leave";
  if (input.phase !== "gameover") return "wait";
  return "send";
}

export type ReturnFallbackAction = "leave" | "stay";

/**
 * The host's fallback timer. Leave only if that press is still waiting, this
 * client is still host, and the phase never became `lobby`.
 */
export function decideReturnFallback(input: {
  pending: boolean;
  phase: string;
  isHost: boolean;
}): ReturnFallbackAction {
  if (!input.pending) return "stay";
  if (!input.isHost) return "stay";
  if (input.phase === "lobby") return "stay";
  return "leave";
}

export type GameOverNavigation = "lobby" | "none";

/**
 * Every client, including one that did not press BACK TO LOBBY.
 * Navigate when a Game Over handoff sees phase `lobby` and the room is still
 * connected. Ready flags are not an input: the first lobby patch still has
 * the old `isReady` values.
 */
export function navigationOnPhase(input: {
  trackingGameOver: boolean;
  nextPhase: string;
  hasRoom: boolean;
}): GameOverNavigation {
  if (!input.trackingGameOver) return "none";
  if (input.nextPhase !== "lobby") return "none";
  if (!input.hasRoom) return "none";
  return "lobby";
}

/**
 * What a Game Over state patch should do.
 * `sync-seats` keeps `isHost` live so the button can move to a new host.
 * `enter-lobby` is the shared navigation, for the host and everyone else.
 */
export function gameOverPatchEffect(input: {
  trackingGameOver: boolean;
  nextPhase: string;
  hasRoom: boolean;
}): "sync-seats" | "enter-lobby" | "none" {
  if (input.nextPhase === "gameover") return "sync-seats";
  if (navigationOnPhase(input) === "lobby") return "enter-lobby";
  return "none";
}

/** Same rule as the lobby rounds control: host, waiting lobby, server sent a length. */
export function hostControlsAvailable(input: {
  isHost: boolean;
  phase: string;
  matchLengthSupported: boolean;
}): boolean {
  return input.matchLengthSupported && input.isHost && input.phase === "lobby";
}

export type LobbyReturnControl =
  | {
      kind: "button";
      label: typeof BACK_TO_LOBBY_LABEL;
      disabled: false;
      hint: typeof HOST_RETURN_HINT;
    }
  | {
      kind: "button";
      label: typeof RETURNING_LABEL;
      disabled: true;
      hint: typeof HOST_RETURN_HINT;
    }
  | {
      kind: "waiting";
      label: typeof WAITING_FOR_HOST_LABEL;
      hint: typeof NON_HOST_WAIT_HINT;
    };

/**
 * The Game Over slot. The host gets the button. After they press, it stays
 * disabled until the phase changes. Everyone else sees the waiting label,
 * including when the host flag moves away from a client that already pressed.
 */
export function lobbyReturnControl(input: {
  isHost: boolean;
  returning: boolean;
}): LobbyReturnControl {
  if (!input.isHost) {
    return { kind: "waiting", label: WAITING_FOR_HOST_LABEL, hint: NON_HOST_WAIT_HINT };
  }
  if (input.returning) {
    return { kind: "button", label: RETURNING_LABEL, disabled: true, hint: HOST_RETURN_HINT };
  }
  return { kind: "button", label: BACK_TO_LOBBY_LABEL, disabled: false, hint: HOST_RETURN_HINT };
}

/**
 * True when a non-host may leave alone.
 * The clock starts when Game Over appears, not when the host flag moves.
 * The host never uses this; their button is BACK TO LOBBY.
 */
export function nonHostLeaveVisible(input: {
  isHost: boolean;
  gameOverAtMs: number | null;
  nowMs: number;
}): boolean {
  if (input.isHost) return false;
  if (input.gameOverAtMs == null || !Number.isFinite(input.gameOverAtMs)) return false;
  if (!Number.isFinite(input.nowMs)) return false;
  return input.nowMs - input.gameOverAtMs >= NON_HOST_LEAVE_MS;
}

/** Non-host LEAVE disconnects only this client. It does not send `return_to_lobby`. */
export function decideNonHostLeave(input: {
  isHost: boolean;
  gameOverAtMs: number | null;
  nowMs: number;
}): "leave-self" | "none" {
  return nonHostLeaveVisible(input) ? "leave-self" : "none";
}

export interface SeatSnapshot {
  id: string;
  name: string;
  /** Verified online account id when the server sends it. Empty in Party Mode. */
  userId?: string;
  isReady: boolean;
  isHost: boolean;
  isConnected: boolean;
  score: number;
  drinks: number;
  gameScore: number;
  gameData: string;
  cards: string[];
  earnedRounds: (number | null)[];
  activeEffects: string;
  betWager: number;
  betPayout: number;
  betNet: number;
  betRank: number;
  readyDeadlineAt: number;
}

export interface SeatSource {
  id?: unknown;
  name?: unknown;
  userId?: unknown;
  isReady?: unknown;
  isHost?: unknown;
  isConnected?: unknown;
  score?: unknown;
  drinks?: unknown;
  gameScore?: unknown;
  gameData?: unknown;
  cards?: unknown;
  earnedRounds?: unknown;
  activeEffects?: unknown;
  betWager?: unknown;
  betPayout?: unknown;
  betNet?: unknown;
  betRank?: unknown;
  readyDeadlineAt?: unknown;
}

function readCount(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function readCards(cards: unknown): string[] {
  if (!cards) return [];
  if (Array.isArray(cards)) return cards.map((entry) => String(entry));
  if (
    typeof cards === "object" &&
    cards !== null &&
    "toArray" in cards &&
    typeof (cards as { toArray?: unknown }).toArray === "function"
  ) {
    try {
      const listed = (cards as { toArray: () => unknown[] }).toArray();
      return Array.isArray(listed) ? listed.map((entry) => String(entry)) : [];
    } catch {
      return [];
    }
  }
  try {
    return Array.from(cards as ArrayLike<unknown>).map((entry) => String(entry));
  } catch {
    return [];
  }
}

/**
 * One seat from a room patch. `isReady` is copied. The first lobby patch still
 * carries the old flags; this does not clear them.
 * A missing `isConnected` means connected, matching the rest of the client.
 */
export function readSeatSnapshot(player: SeatSource, fallbackId = ""): SeatSnapshot {
  const id = typeof player.id === "string" && player.id ? player.id : fallbackId;
  const userId = typeof player.userId === "string" ? player.userId.trim() : "";
  return {
    id,
    name: typeof player.name === "string" ? player.name : "",
    ...(userId ? { userId } : {}),
    isReady: !!player.isReady,
    isHost: !!player.isHost,
    isConnected: player.isConnected !== false,
    score: readCount(player.score),
    drinks: readCount(player.drinks),
    gameScore: readCount(player.gameScore),
    gameData: typeof player.gameData === "string" ? player.gameData : "",
    cards: readCards(player.cards),
    earnedRounds: readEarnedRounds(player.earnedRounds),
    activeEffects: typeof player.activeEffects === "string" ? player.activeEffects : "",
    betWager: readCount(player.betWager),
    betPayout: readCount(player.betPayout),
    betNet: readCount(player.betNet),
    betRank: readCount(player.betRank),
    readyDeadlineAt: readCount(player.readyDeadlineAt),
  };
}

export interface ReturnDrinkChain {
  id: string;
  holderId: string;
  drinks: number;
  deflections: number;
  drinksToPass: number;
}

/** Fields the server puts in the patch that sets `phase` to `lobby`. */
export interface ReturnLobbyPatch {
  roundCount: number;
  totalRounds?: number;
  matchLengthSupported?: boolean;
  players: SeatSnapshot[];
  timer: number;
  currentGameType: string;
  currentCategory: string;
  podium: PodiumEntry[];
  selectedPlayers: string[];
  lastWinners: string[];
  lastLosers: string[];
  drinkChains: Record<string, ReturnDrinkChain>;
  lastGameResult: string;
  wheelLanded: boolean | null;
  isBettingRound: boolean | null;
  bettingPot: number;
  bettingRefunded: boolean;
  readyCount: number | null;
  connectedCount: number | null;
}

interface ClientMatchState {
  totalRounds: number;
  matchLengthSupported: boolean;
  clientMatchGeneration: number;
}

/**
 * Store write for the lobby patch. Keeps the room, the names, the host flags
 * in `players`, `totalRounds`, and this client's `sessionId`. Clears client
 * caches the server does not send (coin nets, payout event, card popups,
 * spin count, practice) and the Game Over lists (`podium` from the patch,
 * `standings` and `hostPlayerId` here). Does not change `isReady` except by
 * storing `patch.players` as given. Bumps `clientMatchGeneration` so
 * card-dock and Simon screens remount.
 */
export function applyReturnToLobby<T extends ClientMatchState>(
  previous: T,
  patch: ReturnLobbyPatch,
): T {
  return {
    ...previous,
    players: patch.players.map((player) => ({
      ...player,
      cards: [...player.cards],
      earnedRounds: [...player.earnedRounds],
    })),
    selectedPlayers: [...patch.selectedPlayers],
    gamePhase: "lobby",
    timer: patch.timer,
    currentGameType: patch.currentGameType,
    currentCategory: patch.currentCategory,
    lastWinners: [...patch.lastWinners],
    lastLosers: [...patch.lastLosers],
    drinkChains: { ...patch.drinkChains },
    lastGameResult: patch.lastGameResult,
    practiceState: null,
    pendingCardAward: null,
    cardAnnouncement: null,
    cardError: null,
    spinCount: 0,
    roundCount: patch.roundCount,
    totalRounds:
      typeof patch.totalRounds === "number" ? patch.totalRounds : previous.totalRounds,
    podium: patch.podium.map((entry) => ({ ...entry })),
    standings: [],
    hostPlayerId: "",
    matchLengthSupported: patch.matchLengthSupported || previous.matchLengthSupported,
    readyCount: patch.readyCount,
    connectedCount: patch.connectedCount,
    lobbyError: null,
    wheelHold: null,
    wheelLanded: patch.wheelLanded,
    isBettingRound: patch.isBettingRound,
    bettingPot: patch.bettingPot,
    bettingRefunded: patch.bettingRefunded,
    bettingRound: null,
    bettingPayout: null,
    scorePopBlocked: false,
    chartCoinNets: null,
    clientMatchGeneration: (previous.clientMatchGeneration ?? 0) + 1,
  } as T;
}
