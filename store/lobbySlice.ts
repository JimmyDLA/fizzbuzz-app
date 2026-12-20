import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { chartCoinNetsFromPayout } from "../utils/chartCoins";
import { applyReturnToLobby, type ReturnLobbyPatch } from "../utils/returnToLobby";
import {
  DEFAULT_TOTAL_ROUNDS,
  GameOverPayload,
  PodiumEntry,
  StandingEntry,
  podiumEqual,
  standingsEqual,
} from "../utils/rounds";

export interface PendingCardAward {
  cardId: string;
  reason: string;
  message: string;
  /** Round stamped on the award. Absent on older servers. */
  earnedRound?: number;
}

export interface CardErrorNotice {
  cardId: string;
  code: string;
  message: string;
  earnedRound?: number;
  id: number;
}

/**
 * One player's merged drink total for this resolution.
 * Mirrors server `DrinkChain`. `LobbyState.drinkChains` is keyed by holder session id.
 */
export interface DrinkChain {
  /** Same as `holderId`. The map key on `drinkChains`. */
  id: string;
  holderId: string;
  /** Merged drinks this player currently owes for this resolution. */
  drinks: number;
  /** Deflections already included in this total. 0 means an untouched loss. */
  deflections: number;
  /**
   * Amount the holder's next Shield will pass.
   * An untouched loss passes `drinks`. Once any deflection is part of the total, the next pass is `drinks + 1`. No cap.
   */
  drinksToPass: number;
}

/**
 * `CardUsedEvent` payload. For Shield, `drinkCount` and `drinksToPass` are the amount just passed.
 */
export interface CardUsedEvent {
  userId?: string;
  playerName?: string;
  cardId?: string;
  targetName?: string;
  targetPlayerId?: string;
  drinkCount?: number;
  drinksToPass?: number;
  deflections?: number;
  description?: string;
  message?: string;
  /** Wild Card kept this betting round in Battle Royale. */
  forcedBattleRoyale?: boolean;
}

export interface CardAnnouncement {
  cardId: string;
  playerName: string;
  message: string;
  targetName?: string;
  targetPlayerId?: string;
  drinkCount?: number;
  /** Amount this Shield just passed. Equal to `drinkCount` on Shield broadcasts. */
  drinksToPass?: number;
  deflections?: number;
  timestamp?: number;
  /** Wild Card kept this betting round in Battle Royale. */
  forcedBattleRoyale?: boolean;
}

/** Player fields mirrored from the Colyseus schema, including the betting round. */
export interface LobbyPlayer {
  id: string;
  name: string;
  /** Verified online account id. Empty in Party Mode. */
  userId?: string;
  isReady: boolean;
  isHost: boolean;
  /** False while the seat is disconnected. Missing on an older server means connected. */
  isConnected: boolean;
  score: number;
  drinks: number;
  gameScore: number;
  gameData: string;
  cards: string[];
  /** Same index as `cards`. Null or a missing entry means the card is usable. */
  earnedRounds: (number | null)[];
  activeEffects: string;
  /** Points already removed from score. 0 outside a locked betting round. */
  betWager: number;
  /** Points paid back from the pot. 0 until the round resolves. */
  betPayout: number;
  /** betPayout − betWager. Equals −betWager while the round is still in play. */
  betNet: number;
  /** 1-based rank. Ties share the best rank. 0 until the pot is paid, and 0 on a refund. */
  betRank: number;
  /**
   * Epoch ms when this online player will be idle-kicked for not readying up.
   * `0` when ready, paused during the start countdown, disconnected, or in-game.
   */
  readyDeadlineAt: number;
}

export interface BettingWagerView {
  playerId: string;
  name: string;
  wager: number;
}

/** Sent once, when the betting round's wheel first starts. */
export interface BettingRoundEvent {
  roundCount: number;
  pot: number;
  mode: "BR";
  wagers: BettingWagerView[];
}

export interface BettingPayoutView {
  playerId: string;
  name: string;
  wager: number;
  payout: number;
  net: number;
  rank: number;
}

export type BettingPayoutReason = "payout" | "no-action" | "aborted" | "unresolved";

/** Sent when the pot is paid or every wager is returned. */
export interface BettingPayoutEvent {
  roundCount: number;
  pot: number;
  refunded: boolean;
  reason: BettingPayoutReason;
  payouts: BettingPayoutView[];
}

export interface BettingStateFields {
  /** Null when the server schema has no `isBettingRound` field. */
  isBettingRound: boolean | null;
  bettingPot: number;
  bettingRefunded: boolean;
  phase: string;
}

export interface LobbyErrorNotice {
  code: string;
  message: string;
}

export interface ServerShutdownNotice {
  message: string;
  graceMs: number | null;
}

export interface OnlineToast {
  id: number;
  message: string;
}

export type OnlineExitKind = "idle-kick" | "seat-expired" | "match-ended";

export interface OnlineExitNotice {
  kind: OnlineExitKind;
  message: string;
}

/** A Wild Card or Respin is in the server's private card lock. Ready must not be sent. */
export interface WheelHold {
  cardId: string;
  startedAt: number;
}

const initialState = {
  playerName: "",
  roomId: "",
  players: [] as LobbyPlayer[],
  isBettingRound: null as boolean | null,
  bettingPot: 0,
  bettingRefunded: false,
  bettingRound: null as BettingRoundEvent | null,
  bettingPayout: null as BettingPayoutEvent | null,
  /**
   * True after a pot payout until a normal round is in play.
   * The chart keeps `chartCoinNets` for that same window and drops them here.
   */
  scorePopBlocked: false,
  /**
   * Betting scoreboard deltas (payout − wager) for the chart coin drop.
   * Kept after the server zeroes betNet on the way back to the chart.
   * Null means this chart return is not a betting settlement.
   */
  chartCoinNets: null as Record<string, number> | null,
  selectedPlayers: [] as string[],
  gamePhase: "lobby", // lobby, chart, wheel, countdown, playing, resolution, gameover
  timer: 0,
  currentGameType: "",
  currentCategory: "",
  lastWinners: [] as string[],
  lastLosers: [] as string[],
  drinkChains: {} as Record<string, DrinkChain>,
  lastGameResult: "",
  practiceState: null,
  gameMode: null, // null, 'drinking', 'party'
  ageVerified: false,
  birthYear: null,
  theme: "light" as "light" | "dark",
  isMusicOn: false,
  pendingCardAward: null as PendingCardAward | null,
  cardAnnouncement: null as CardAnnouncement | null,
  cardError: null as CardErrorNotice | null,
  spinCount: 0,
  totalRounds: DEFAULT_TOTAL_ROUNDS as number,
  /** LobbyState.roundCount. 0 until the server sends it. */
  roundCount: 0,
  podium: [] as PodiumEntry[],
  /** True only after this room's state includes totalRounds. Older servers omit it. */
  matchLengthSupported: false,
  readyCount: null as number | null,
  connectedCount: null as number | null,
  lobbyError: null as LobbyErrorNotice | null,
  /**
   * Set when the server broadcasts `server_shutting_down`.
   * Kept after `resetMatch` so the disconnect is explained on the home screen.
   */
  serverShutdownNotice: null as ServerShutdownNotice | null,
  wheelHold: null as WheelHold | null,
  /**
   * Server `LobbyState.wheelLanded`.
   * True after this round's wheel has committed a result.
   * Null when the server schema has no field (older server): Respin's Use
   * stays enabled the way it is today.
   */
  wheelLanded: null as boolean | null,
  /**
   * `LobbyState.standings`, appended on the server after `wheelLanded`.
   * Each row is `sessionId`, `name`, `points`, `place`, `tied`.
   * Empty until Game Over, and cleared with `podium` on return to the lobby.
   */
  standings: [] as StandingEntry[],
  /**
   * `LobbyState.hostPlayerId`, appended after `standings`.
   * Session id of the connected host at Game Over. Empty before then.
   * Cleared with `standings` when the room returns to the lobby.
   * The footer still reads host from `players[].isHost`.
   */
  hostPlayerId: "",
  /**
   * This client's `room.sessionId`, captured at join.
   * YOU is `standings[].sessionId === sessionId`. Not a server field.
   * Stays across a return to the same room.
   */
  sessionId: "",
  /**
   * Bumps when Game Over returns to this room's lobby.
   * Card dock and Simon remount on it so the next game has no leftover UI.
   * Not a server field.
   */
  clientMatchGeneration: 0,
  /**
   * Party rooms use a typed name and a 4-digit code.
   * Online rooms come from `/single/matchmaking` and have no host controls.
   */
  matchKind: null as "party" | "online" | null,
  /** OnlineRoom `startsAt`. Epoch ms when the ready-up countdown ends. 0 when idle. */
  startsAt: 0,
  /** Last `countdown_cancelled` reason. Cleared when a new countdown starts. */
  countdownCancelReason: null as string | null,
  /** Non-blocking online toast (countdown cancelled, join, leave). */
  onlineToast: null as OnlineToast | null,
  onlineToastSeq: 0,
  /** True while an online room is attempting to rejoin after a drop. */
  reconnecting: false,
  /**
   * Full-screen online exit. Kept across `resetMatch` so the kicked / removed
   * / match-ended screen can still explain why the room is gone.
   */
  onlineExit: null as OnlineExitNotice | null,
  /** Epoch ms when a re-queue cooldown ends. 0 when none. Kept across `resetMatch`. */
  requeueCooldownUntil: 0,
};

export const lobbySlice = createSlice({
  name: "lobby",
  initialState,
  reducers: {
    setPlayerName: (state, action) => {
      state.playerName = action.payload;
    },
    setRoomId: (state, action) => {
      state.roomId = action.payload;
    },
    setPlayers: (state, action) => {
      state.players = action.payload;
    },
    setSelectedPlayers: (state, action) => {
      state.selectedPlayers = action.payload;
    },
    setGamePhase: (state, action) => {
      if (state.gamePhase === action.payload) return;
      state.gamePhase = action.payload;
    },
    /**
     * One store write for a room patch. Counts land before phase so a
     * subscriber never sees the new phase with the previous roundCount.
     */
    applyRoomProgress: (
      state,
      action: {
        payload: {
          phase: string;
          roundCount?: number;
          totalRounds?: number;
          matchLengthSupported?: boolean;
        };
      },
    ) => {
      const { phase, roundCount, totalRounds, matchLengthSupported } = action.payload;
      if (typeof totalRounds === "number" && state.totalRounds !== totalRounds) {
        state.totalRounds = totalRounds;
      }
      if (typeof roundCount === "number" && state.roundCount !== roundCount) {
        state.roundCount = roundCount;
      }
      if (matchLengthSupported && !state.matchLengthSupported) {
        state.matchLengthSupported = true;
      }
      if (state.gamePhase !== phase) {
        state.gamePhase = phase;
      }
    },
    setTimer: (state, action) => {
      state.timer = action.payload;
    },
    setGameType: (state, action) => {
      state.currentGameType = action.payload;
    },
    setGameCategory: (state, action) => {
      state.currentCategory = action.payload;
    },
    setLastWinners: (state, action) => {
      state.lastWinners = action.payload;
    },
    setLastLosers: (state, action) => {
      state.lastLosers = action.payload;
    },
    setDrinkChains: (state, action) => {
      state.drinkChains = action.payload;
    },
    setLastGameResult: (state, action) => {
      state.lastGameResult = action.payload;
    },
    setPracticeState: (state, action) => {
      state.practiceState = action.payload;
    },
    setGameMode: (state, action) => {
      state.gameMode = action.payload;
    },
    setAgeVerified: (state, action) => {
      state.ageVerified = action.payload;
    },
    setBirthYear: (state, action) => {
      state.birthYear = action.payload;
    },
    toggleTheme: (state) => {
      state.theme = state.theme === "light" ? "dark" : "light";
    },
    setTheme: (state, action) => {
      state.theme = action.payload;
    },
    toggleMusic: (state) => {
      state.isMusicOn = !state.isMusicOn;
    },
    setMusicEnabled: (state, action) => {
      state.isMusicOn = action.payload;
    },
    setPendingCardAward: (state, action) => {
      state.pendingCardAward = action.payload;
    },
    clearPendingCardAward: (state) => {
      state.pendingCardAward = null;
    },
    setCardAnnouncement: (state, action) => {
      state.cardAnnouncement = action.payload;
    },
    clearCardAnnouncement: (state) => {
      state.cardAnnouncement = null;
    },
    setCardError: (
      state,
      action: { payload: Omit<CardErrorNotice, "id"> },
    ) => {
      state.cardError = {
        ...action.payload,
        id: (state.cardError?.id ?? 0) + 1,
      };
    },
    clearCardError: (state) => {
      state.cardError = null;
    },
    incrementSpinCount: (state) => {
      state.spinCount += 1;
    },
    setBettingState: (state, action: PayloadAction<BettingStateFields>) => {
      state.isBettingRound = action.payload.isBettingRound;
      state.bettingPot = action.payload.bettingPot;
      state.bettingRefunded = action.payload.bettingRefunded;
      if (action.payload.isBettingRound === false) {
        state.bettingRound = null;
        state.bettingPayout = null;
      }
      const phase = action.payload.phase;
      if (
        action.payload.isBettingRound === false &&
        (phase === "wheel" || phase === "countdown" || phase === "playing")
      ) {
        state.scorePopBlocked = false;
        state.chartCoinNets = null;
      }
    },
    setBettingRound: (state, action: PayloadAction<BettingRoundEvent>) => {
      state.bettingRound = action.payload;
      state.bettingPayout = null;
      state.isBettingRound = true;
      state.bettingPot = action.payload.pot;
      state.bettingRefunded = false;
    },
    setBettingPayout: (state, action: PayloadAction<BettingPayoutEvent>) => {
      state.bettingPayout = action.payload;
      state.bettingRefunded = action.payload.refunded;
      state.bettingPot = action.payload.pot;
      state.scorePopBlocked = true;
      state.chartCoinNets = chartCoinNetsFromPayout(action.payload.payouts);
    },
    clearBetting: (state) => {
      state.isBettingRound = null;
      state.bettingPot = 0;
      state.bettingRefunded = false;
      state.bettingRound = null;
      state.bettingPayout = null;
      state.scorePopBlocked = false;
      state.chartCoinNets = null;
    },
    setTotalRounds: (state, action) => {
      if (state.totalRounds === action.payload) return;
      state.totalRounds = action.payload;
    },
    setRoundCount: (state, action) => {
      if (state.roundCount === action.payload) return;
      state.roundCount = action.payload;
    },
    setMatchLengthSupported: (state, action) => {
      if (state.matchLengthSupported === action.payload) return;
      state.matchLengthSupported = action.payload;
    },
    setPodium: (state, action) => {
      if (podiumEqual(state.podium, action.payload)) return;
      state.podium = action.payload;
    },
    setGameOver: (state, action: { payload: GameOverPayload }) => {
      const payload = action.payload;
      const nextCount = payload.roundCount > 0 ? payload.roundCount : state.roundCount;
      const nextTotal = payload.totalRounds > 0 ? payload.totalRounds : state.totalRounds;
      const nextPodium = payload.podium.length > 0 ? payload.podium : state.podium;
      const nextStandings = payload.standings.length > 0 ? payload.standings : state.standings;
      const nextHost = payload.hostPlayerId ? payload.hostPlayerId : state.hostPlayerId;
      if (
        state.gamePhase === "gameover" &&
        state.roundCount === nextCount &&
        state.totalRounds === nextTotal &&
        podiumEqual(state.podium, nextPodium) &&
        standingsEqual(state.standings, nextStandings) &&
        state.hostPlayerId === nextHost
      ) {
        return;
      }
      state.roundCount = nextCount;
      state.totalRounds = nextTotal;
      state.podium = nextPodium;
      state.standings = nextStandings;
      state.hostPlayerId = nextHost;
      state.gamePhase = "gameover";
    },
    setSessionId: (state, action: PayloadAction<string>) => {
      if (state.sessionId === action.payload) return;
      state.sessionId = action.payload;
    },
    setMatchKind: (state, action: PayloadAction<"party" | "online" | null>) => {
      state.matchKind = action.payload;
    },
    setStartsAt: (state, action: PayloadAction<number>) => {
      const next = typeof action.payload === "number" && Number.isFinite(action.payload) ? action.payload : 0;
      state.startsAt = next > 0 ? next : 0;
      if (state.startsAt > 0) state.countdownCancelReason = null;
    },
    setCountdownCancelReason: (state, action: PayloadAction<string | null>) => {
      state.countdownCancelReason = action.payload;
    },
    pushOnlineToast: (state, action: PayloadAction<string>) => {
      const message = action.payload.trim();
      if (!message) return;
      state.onlineToastSeq += 1;
      state.onlineToast = { id: state.onlineToastSeq, message };
    },
    clearOnlineToast: (state) => {
      state.onlineToast = null;
    },
    setReconnecting: (state, action: PayloadAction<boolean>) => {
      state.reconnecting = action.payload;
    },
    setOnlineExit: (state, action: PayloadAction<OnlineExitNotice | null>) => {
      state.onlineExit = action.payload;
    },
    clearOnlineExit: (state) => {
      state.onlineExit = null;
    },
    setRequeueCooldownUntil: (state, action: PayloadAction<number>) => {
      const next = typeof action.payload === "number" && Number.isFinite(action.payload) ? action.payload : 0;
      state.requeueCooldownUntil = next > 0 ? next : 0;
    },
    setReadyCount: (state, action) => {
      state.readyCount = action.payload;
    },
    setConnectedCount: (state, action) => {
      state.connectedCount = action.payload;
    },
    setLobbyError: (state, action) => {
      state.lobbyError = action.payload;
    },
    clearLobbyError: (state) => {
      state.lobbyError = null;
    },
    setServerShutdownNotice: (state, action: PayloadAction<ServerShutdownNotice>) => {
      state.serverShutdownNotice = action.payload;
    },
    clearServerShutdownNotice: (state) => {
      state.serverShutdownNotice = null;
    },
    setWheelHold: (state, action) => {
      state.wheelHold = action.payload;
    },
    clearWheelHold: (state) => {
      state.wheelHold = null;
    },
    setWheelLanded: (state, action: PayloadAction<boolean | null>) => {
      state.wheelLanded = action.payload;
    },
    /**
     * Game Over → waiting lobby of the same room.
     * Stores the server patch, including ready flags that may still be true.
     */
    acceptReturnToLobby: (state, action: PayloadAction<ReturnLobbyPatch>) => {
      return applyReturnToLobby(state, action.payload);
    },
    resetMatch: (state) => {
      state.roomId = "";
      state.players = [];
      state.selectedPlayers = [];
      state.gamePhase = "lobby";
      state.timer = 0;
      state.currentGameType = "";
      state.currentCategory = "";
      state.lastWinners = [];
      state.lastLosers = [];
      state.drinkChains = {};
      state.lastGameResult = "";
      state.practiceState = null;
      state.pendingCardAward = null;
      state.cardAnnouncement = null;
      state.cardError = null;
      state.spinCount = 0;
      state.totalRounds = DEFAULT_TOTAL_ROUNDS;
      state.roundCount = 0;
      state.podium = [];
      state.standings = [];
      state.hostPlayerId = "";
      state.sessionId = "";
      state.matchLengthSupported = false;
      state.readyCount = null;
      state.connectedCount = null;
      state.lobbyError = null;
      state.wheelHold = null;
      state.wheelLanded = null;
      state.isBettingRound = null;
      state.bettingPot = 0;
      state.bettingRefunded = false;
      state.bettingRound = null;
      state.bettingPayout = null;
      state.scorePopBlocked = false;
      state.chartCoinNets = null;
      state.clientMatchGeneration = 0;
      state.matchKind = null;
      state.startsAt = 0;
      state.countdownCancelReason = null;
      state.onlineToast = null;
      state.reconnecting = false;
    },
  },
});

export const {
  setPlayerName,
  setRoomId,
  setPlayers,
  setSelectedPlayers,
  setGamePhase,
  applyRoomProgress,
  setTimer,
  setGameType,
  setGameCategory,
  setLastWinners,
  setLastLosers,
  setDrinkChains,
  setLastGameResult,
  setPracticeState,
  setGameMode,
  setAgeVerified,
  setBirthYear,
  toggleTheme,
  setTheme,
  toggleMusic,
  setMusicEnabled,
  setPendingCardAward,
  clearPendingCardAward,
  setCardAnnouncement,
  clearCardAnnouncement,
  setCardError,
  clearCardError,
  incrementSpinCount,
  setBettingState,
  setBettingRound,
  setBettingPayout,
  clearBetting,
  setTotalRounds,
  setRoundCount,
  setMatchLengthSupported,
  setPodium,
  setGameOver,
  setSessionId,
  setMatchKind,
  setStartsAt,
  setCountdownCancelReason,
  pushOnlineToast,
  clearOnlineToast,
  setReconnecting,
  setOnlineExit,
  clearOnlineExit,
  setRequeueCooldownUntil,
  setReadyCount,
  setConnectedCount,
  setLobbyError,
  clearLobbyError,
  setServerShutdownNotice,
  clearServerShutdownNotice,
  setWheelHold,
  clearWheelHold,
  setWheelLanded,
  acceptReturnToLobby,
  resetMatch,
} = lobbySlice.actions;
export default lobbySlice.reducer;
