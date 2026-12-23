import type { Room } from '@colyseus/sdk';
import * as Colyseus from '@colyseus/sdk';
import Constants from 'expo-constants';
import { setGameCategory, setGamePhase, setGameType, setLastLosers, setLastWinners, setPlayers, setRoomId, setSelectedPlayers, setTimer, setLastGameResult, setPracticeState, setPendingCardAward, setCardAnnouncement, setCardError, incrementSpinCount, setPodium, setGameOver, setSessionId, resetMatch, applyRoomProgress, setMatchLengthSupported, setDrinkChains, setReadyCount, setConnectedCount, setLobbyError, clearLobbyError, setServerShutdownNotice, clearServerShutdownNotice, setWheelHold, clearWheelHold, setWheelLanded, setBettingState, setBettingRound, setBettingPayout, acceptReturnToLobby, setMatchKind, setStartsAt, setCountdownCancelReason, setPlayerName, pushOnlineToast, setReconnecting, setOnlineExit, clearOnlineExit, setRequeueCooldownUntil } from './lobbySlice';
import type { BettingPayoutEvent, BettingPayoutReason, BettingRoundEvent, CardUsedEvent } from './lobbySlice';
import { store } from './store';
import { readServerBettingFlag } from '../utils/betting';
import { readWheelLanded } from '../utils/respin';
import { EARNED_THIS_ROUND_MESSAGE } from '../utils/cardRound';
import { DEFAULT_TOTAL_ROUNDS, GameOverPayload, isRoundsErrorCode, mergeGameOver, normalizePodium, normalizeStandings, roundsErrorMessage } from '../utils/rounds';
import {
  RETURN_TO_LOBBY_FALLBACK_MS,
  RETURN_TO_LOBBY_MESSAGE,
  decideHomePress,
  decideReturnFallback,
  decideNonHostLeave,
  gameOverPatchEffect,
  readSeatSnapshot,
  type ReturnLobbyPatch,
} from '../utils/returnToLobby';
import { readDrinkChains } from '../utils/shieldPass';
import { getBlockedUserIds } from '../utils/blockedUsers';
import { getVisiblePlayerName } from '../utils/moderation';
import { resolveAppServerUrls } from '../utils/appServerUrl';
import {
  SERVER_SHUTTING_DOWN,
  readServerShuttingDown,
} from '../utils/serverShutdown';
import {
  DEV_AWARD_CARD,
  DEV_FORCE_BETTING,
  DEV_FORCE_BETTING_RESULT,
  DEV_START_WHEEL,
  classifyDevCommandResult,
  devAwardCardMessage,
  devAwardLandedMessage,
  devCardLanded,
  devCommandNotSentMessage,
  devForceBettingNotice,
  devStartWheelMessage,
  publishDevCommandNotice,
  readCardList,
  readDevForceBettingStatus,
  type DevCommandName,
  type DevCommandNotice,
  type DevForceBettingStatus,
} from '../utils/devMenu';
import { findLocalPlayer } from '../utils/localPlayer';
import {
  COUNTDOWN_CANCELLED_EVENT,
  ONLINE_ROOM_NAME,
  buildOnlineJoinOptions,
  countdownCancelledCopy,
  matchExitRoute,
  matchLobbyRoute,
  readCountdownCancelReason,
  SINGLE_HOME_ROUTE,
} from '../utils/matchmaking';
import {
  claimMatchmakingExit,
  matchmakingExitGate,
} from '../utils/matchmakingExitNavigation';
import {
  exitTo,
  forwardReplace,
  setPendingReplaceAnimation,
} from '../utils/screenTransitions';
import { onlineJoinLifecycle } from '../utils/onlineJoinLifecycle';
import {
  IDLE_KICK_EVENT,
  IDLE_KICK_TITLE,
  MATCH_ENDED_BODY,
  SEAT_EXPIRED_TITLE,
  SINGLE_KICKED_ROUTE,
  SINGLE_MATCH_ENDED_ROUTE,
  SINGLE_REMOVED_ROUTE,
  decideEarlyMatchEnd,
  decideOnlineLeave,
  diffRosterToasts,
  isIdleKickLeave,
  onlineMatchHasScores,
  podiumFromStandings,
  readIdleKick,
  standingsFromPlayers,
  type IdleKickNotice,
  type RosterSeat,
} from '../utils/onlineEdgeCases';
import {
  connectedLobbySize,
  noteOnlineLobbyRoster,
  noteOnlineMatchCompleted,
  noteOnlineMatchLeftEarly,
  noteOnlinePhase,
  noteOnlineQueueJoined,
  noteOnlineReadyTimeoutKick,
  resetOnlineAnalyticsSession,
} from '../utils/onlineAnalytics';



let client: Colyseus.Client | null = null;
/** True after `server_shutting_down` until the matching `onLeave` finishes. */
let serverShutdownActive = false;

function getClient(): Colyseus.Client {
  if (client) return client;
  const urls = resolveAppServerUrls();
  console.log(`[Colyseus] Connecting to endpoint: ${urls.socketUrl}`);
  console.log(`[Colyseus] Detection Info: manifest=${Constants.expoConfig?.hostUri}, experience=${Constants.experienceUrl}, debugger=${(Constants as any).debuggerHost}`);
  client = new Colyseus.Client(urls.socketUrl);
  return client;
}

function noteServerShuttingDown(room: { reconnection?: { enabled: boolean } }, payload: unknown) {
  const notice = readServerShuttingDown(payload);
  serverShutdownActive = true;
  if (room.reconnection) {
    room.reconnection.enabled = false;
  }
  store.dispatch(setServerShutdownNotice(notice));
}

const BETTING_PAYOUT_REASONS: BettingPayoutReason[] = ["payout", "no-action", "aborted", "unresolved"];

const readNumber = (value: unknown): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const readBettingRound = (event: any): BettingRoundEvent => {
  const wagers = Array.isArray(event?.wagers) ? event.wagers : [];
  return {
    roundCount: readNumber(event?.roundCount),
    pot: readNumber(event?.pot),
    mode: "BR",
    wagers: wagers.map((row: any) => ({
      playerId: String(row?.playerId ?? ""),
      name: String(row?.name ?? ""),
      wager: readNumber(row?.wager),
    })),
  };
};

const readBettingPayout = (event: any): BettingPayoutEvent => {
  const payouts = Array.isArray(event?.payouts) ? event.payouts : [];
  const reason = BETTING_PAYOUT_REASONS.includes(event?.reason) ? event.reason : "payout";
  return {
    roundCount: readNumber(event?.roundCount),
    pot: readNumber(event?.pot),
    refunded: event?.refunded === true,
    reason,
    payouts: payouts.map((row: any) => ({
      playerId: String(row?.playerId ?? ""),
      name: String(row?.name ?? ""),
      wager: readNumber(row?.wager),
      payout: readNumber(row?.payout),
      net: readNumber(row?.net),
      rank: readNumber(row?.rank),
    })),
  };
};

let currentRoom: Room | null = null;
/** Bumped when a new room join starts so a late `onLeave` from the previous seat cannot navigate. */
let roomListenGeneration = 0;
/** Survives `resetMatch` so a leave can still return online players to the hub. */
let lastMatchKind: "party" | "online" | null = null;
/** True when this client asked to leave, so `onLeave` does not look like a dropped seat. */
let intentionalLeave = false;
/** Last `idle_kick` payload, consumed by the matching `onLeave`. */
let pendingIdleKick: IdleKickNotice | null = null;
/** Roster snapshot used to toast joins and leaves after the first state sync. */
let rosterSnapshot: RosterSeat[] | null = null;
/** Set when an online match ends because too few seats remain. */
let matchEndedEarly = false;
let practiceRoom: Room | null = null;
/**
 * Set when Game Over is on screen.
 * A current server keeps the room open so the host can send `return_to_lobby`.
 * An older server closes the socket. That close must keep the podium up and
 * must not start a reconnect. Seat patches still apply so `isHost` can move.
 */
let gameOverActive = false;
let gameOverPayload: GameOverPayload | null = null;
let podiumRouted = false;
/** True after this return already replaced the route with the waiting lobby. */
let lobbyReturnRouted = false;
/** Host pressed BACK TO LOBBY and the phase has not changed yet. */
let returnPending = false;
let returnTimer: ReturnType<typeof setTimeout> | null = null;
/** When Game Over first appeared. Non-host LEAVE waits from this instant. */
let gameOverShownAtMs: number | null = null;
/** Colyseus 0.17 drops the socket if the client sends a message the room did not register. */
let matchLengthSupported = false;
let wheelHoldTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Wild Card and Respin lock the wheel for 3s, then clear every isReady as the
 * spin lands. If that spin is refused, the private lock lifts 3s later and no
 * SpinWheelEvent is sent. Hold Ready until the spin event, or this fallback.
 */
const WHEEL_HOLD_FALLBACK_MS = 6500;
/** Long enough for a local state patch, short enough that a dead button is obvious. */
const DEV_COMMAND_ACK_MS = 1200;

type PendingDevAck = {
  command: DevCommandName;
  cardId?: string;
  targetPlayerId?: string;
  cardsBefore: string[];
  playerName: string;
  rejection: string | null;
  forceBettingStatus: DevForceBettingStatus | null;
  timer: ReturnType<typeof setTimeout>;
};

let pendingDevAck: PendingDevAck | null = null;

function devMenuFeedbackEnabled(): boolean {
  return typeof __DEV__ !== "undefined" && __DEV__;
}

function clearDevAckTimer() {
  if (!pendingDevAck) return;
  clearTimeout(pendingDevAck.timer);
  pendingDevAck = null;
}

function roomPlayer(room: { state?: any } | null, playerId: string): any {
  return room?.state?.players?.get?.(playerId);
}

function publishDevNotice(notice: DevCommandNotice) {
  console.warn(`[DEV MODE] ${notice.message}`);
  publishDevCommandNotice(notice);
}

function finishDevAck() {
  const pending = pendingDevAck;
  pendingDevAck = null;
  if (!pending) return;
  const room = currentRoom;
  const phase = typeof room?.state?.phase === "string" ? room.state.phase : "";
  const cardLanded =
    pending.command === DEV_AWARD_CARD &&
    !!pending.targetPlayerId &&
    !!pending.cardId &&
    !!room &&
    devCardLanded(
      pending.cardsBefore,
      readCardList(roomPlayer(room, pending.targetPlayerId)?.cards),
      pending.cardId,
    );
  const failure = classifyDevCommandResult({
    command: pending.command,
    phase,
    rejection: pending.rejection,
    cardLanded,
    forceBettingStatus: pending.forceBettingStatus,
  });
  if (!failure) {
    if (pending.command === DEV_AWARD_CARD && pending.cardId) {
      publishDevCommandNotice({
        command: pending.command,
        ok: true,
        message: devAwardLandedMessage(pending.cardId, pending.playerName),
      });
    } else if (pending.command === DEV_FORCE_BETTING && pending.forceBettingStatus) {
      publishDevCommandNotice(devForceBettingNotice(pending.forceBettingStatus));
    } else {
      publishDevCommandNotice(null);
    }
    return;
  }
  publishDevNotice({ command: pending.command, ok: false, message: failure });
}

function armDevAck(next: Omit<PendingDevAck, "timer" | "rejection" | "forceBettingStatus">) {
  if (!devMenuFeedbackEnabled()) return;
  clearDevAckTimer();
  publishDevCommandNotice(null);
  const timer = setTimeout(() => finishDevAck(), DEV_COMMAND_ACK_MS);
  pendingDevAck = { ...next, rejection: null, forceBettingStatus: null, timer };
}

function noteDevForceBettingResult(payload: unknown) {
  if (!pendingDevAck || pendingDevAck.command !== DEV_FORCE_BETTING) return;
  const status = readDevForceBettingStatus(payload);
  if (!status) return;
  clearTimeout(pendingDevAck.timer);
  pendingDevAck.forceBettingStatus = status;
  finishDevAck();
}

function noteDevRejection(message: string) {
  if (!pendingDevAck || !message.trim()) return;
  pendingDevAck.rejection = message;
}

function noteDevWheelStarted() {
  if (!pendingDevAck || pendingDevAck.command !== DEV_START_WHEEL) return;
  clearDevAckTimer();
  publishDevCommandNotice(null);
}

function reportDevCommandNotSent(command: DevCommandName) {
  if (!devMenuFeedbackEnabled()) return;
  clearDevAckTimer();
  publishDevNotice({
    command,
    ok: false,
    message: devCommandNotSentMessage(command),
  });
}

function beginWheelHold(cardId: string) {
  if (wheelHoldTimer) clearTimeout(wheelHoldTimer);
  store.dispatch(setWheelHold({ cardId, startedAt: Date.now() }));
  wheelHoldTimer = setTimeout(() => {
    wheelHoldTimer = null;
    store.dispatch(clearWheelHold());
  }, WHEEL_HOLD_FALLBACK_MS);
}

function endWheelHold() {
  if (wheelHoldTimer) {
    clearTimeout(wheelHoldTimer);
    wheelHoldTimer = null;
  }
  if (store.getState().lobby.wheelHold) {
    store.dispatch(clearWheelHold());
  }
}

function clearReturnWait() {
  returnPending = false;
  if (returnTimer) {
    clearTimeout(returnTimer);
    returnTimer = null;
  }
}

function clearGameOverHandoff() {
  gameOverActive = false;
  gameOverPayload = null;
  podiumRouted = false;
  lobbyReturnRouted = false;
  gameOverShownAtMs = null;
  matchLengthSupported = false;
  clearReturnWait();
  store.dispatch(setMatchLengthSupported(false));
}

function currentPlayerIsHost(): boolean {
  const { playerName, players, sessionId, matchKind } = store.getState().lobby;
  if (matchKind === "online") return false;
  const me = findLocalPlayer(players, sessionId, playerName);
  return !!me?.isHost;
}

function currentMatchKind() {
  return store.getState().lobby.matchKind ?? lastMatchKind;
}

function rememberMatchKind(kind: "party" | "online") {
  lastMatchKind = kind;
  store.dispatch(setMatchKind(kind));
}

function routeToMatchExit() {
  const href = matchExitRoute(currentMatchKind());
  import("expo-router").then(({ router }) => {
    exitTo(router, href);
  });
}

function routeToOnlineExit(href: string) {
  // Idle kick / seat expiry / early match end own this leave. Matchmaking's
  // back handler and a following home `onLeave` must not also slide Play Online in.
  // One replace lands on the exit screen; dismissAll + replace animated twice.
  matchmakingExitGate.claim();
  import("expo-router").then(({ router }) => {
    forwardReplace(router, href);
  });
}

function resetRosterWatch() {
  rosterSnapshot = null;
}

function noteIdleKick(payload: unknown) {
  const notice = readIdleKick(payload);
  if (!notice) return;
  pendingIdleKick = notice;
  if (notice.cooldownUntil && notice.cooldownUntil > Date.now()) {
    store.dispatch(setRequeueCooldownUntil(notice.cooldownUntil));
  } else if (notice.remainingMs > 0) {
    store.dispatch(setRequeueCooldownUntil(Date.now() + notice.remainingMs));
  }
}

function maybeToastRoster(players: { id: string; name: string; userId?: string }[]) {
  if (currentMatchKind() !== "online") {
    rosterSnapshot = players.map((player) => ({ id: player.id, name: player.name, userId: player.userId }));
    return;
  }
  const blocked = getBlockedUserIds();
  const next = players.map((player) => ({
    id: player.id,
    name: getVisiblePlayerName(player.userId, player.name, blocked),
    userId: player.userId,
  }));
  const localId = store.getState().lobby.sessionId;
  const localUserId =
    players.find((player) => player.id === localId)?.userId ??
    store.getState().lobby.players.find((player) => player.id === localId)?.userId;
  const toasts = diffRosterToasts(rosterSnapshot, next, localId, localUserId);
  rosterSnapshot = next;
  for (const message of toasts) {
    store.dispatch(pushOnlineToast(message));
  }
}

function maybeEndOnlineMatchEarly(room: { reconnection?: { enabled: boolean } } | null) {
  if (gameOverActive || matchEndedEarly) return;
  const { matchKind, gamePhase, players, roundCount, podium, standings, totalRounds } = store.getState().lobby;
  const action = decideEarlyMatchEnd({
    matchKind,
    phase: gamePhase,
    seatedCount: players.length,
    hasScores: onlineMatchHasScores({ podium, standings, roundCount, players }),
  });
  if (action === "none") return;
  matchEndedEarly = true;
  if (action === "podium") {
    const ranked = standingsFromPlayers(
      players.map((player) => ({ id: player.id, name: player.name, score: player.score })),
    );
    holdGameOver(room, {
      roundCount,
      totalRounds,
      podium: podium.length > 0 ? podium : podiumFromStandings(ranked),
      standings: standings.length > 0 ? standings : ranked,
      hostPlayerId: "",
    });
    return;
  }
  store.dispatch(setOnlineExit({ kind: "match-ended", message: MATCH_ENDED_BODY }));
  const liveRoom = currentRoom;
  if (liveRoom) {
    liveRoom.reconnection.enabled = false;
    try {
      liveRoom.leave(true);
    } catch (error) {
      console.log("[Colyseus] Early match end leave:", error);
      currentRoom = null;
      onlineJoinLifecycle.release(liveRoom);
      store.dispatch(resetMatch());
      lastMatchKind = null;
      routeToOnlineExit(SINGLE_MATCH_ENDED_ROUTE);
    }
    return;
  }
  store.dispatch(resetMatch());
  lastMatchKind = null;
  routeToOnlineExit(SINGLE_MATCH_ENDED_ROUTE);
}

/** The host flag moved away. Do not leave the room on the old press's timer. */
function cancelReturnIfHostLost() {
  if (!returnPending || currentPlayerIsHost()) return;
  clearReturnWait();
}

function routeToHostJoin() {
  routeToMatchExit();
}

function leaveToHostJoin() {
  routeToHostJoin();
  colyseusService.leaveAfterGameOver();
}

function armReturnFallback() {
  if (returnTimer) clearTimeout(returnTimer);
  returnTimer = setTimeout(() => {
    returnTimer = null;
    const action = decideReturnFallback({
      pending: returnPending,
      phase: store.getState().lobby.gamePhase,
      isHost: currentPlayerIsHost(),
    });
    if (action === "leave") {
      leaveToHostJoin();
      return;
    }
    returnPending = false;
  }, RETURN_TO_LOBBY_FALLBACK_MS);
}

function releaseGameOverForLobby(room: { reconnection?: { enabled: boolean } } | null) {
  gameOverActive = false;
  gameOverPayload = null;
  podiumRouted = false;
  gameOverShownAtMs = null;
  clearReturnWait();
  if (room?.reconnection) {
    room.reconnection.enabled = true;
  }
  endWheelHold();
  clearDevAckTimer();
}

/** Replace the podium with this room's waiting lobby. Does not drop the socket. */
function routeToWaitingLobby() {
  if (lobbyReturnRouted) return;
  lobbyReturnRouted = true;
  import("expo-router").then(({ router }) => {
    exitTo(router, matchLobbyRoute(currentMatchKind()));
  });
}

function readStringList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((entry) => String(entry));
  if (
    typeof value === "object" &&
    value !== null &&
    "toArray" in value &&
    typeof (value as { toArray?: unknown }).toArray === "function"
  ) {
    try {
      const listed = (value as { toArray: () => unknown[] }).toArray();
      return Array.isArray(listed) ? listed.map((entry) => String(entry)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function seatsFromState(state: { players?: { forEach?: (fn: (player: unknown, key: string) => void) => void } }): ReturnLobbyPatch["players"] {
  const players: ReturnLobbyPatch["players"] = [];
  state.players?.forEach?.((player, key) => {
    if (!player || typeof player !== "object") return;
    players.push(readSeatSnapshot(player as Parameters<typeof readSeatSnapshot>[0], key));
  });
  return players;
}

function buildReturnPatch(state: any): ReturnLobbyPatch {
  const progress = readProgress(state);
  return {
    roundCount: typeof state?.roundCount === "number" ? state.roundCount : 0,
    totalRounds: progress.totalRounds,
    matchLengthSupported: progress.matchLengthSupported,
    players: seatsFromState(state),
    timer: readNumber(state?.timer),
    currentGameType: typeof state?.currentGameType === "string" ? state.currentGameType : "",
    currentCategory: typeof state?.currentCategory === "string" ? state.currentCategory : "",
    podium: normalizePodium(state?.podium),
    selectedPlayers: readStringList(state?.selectedPlayers),
    lastWinners: readStringList(state?.lastWinners),
    lastLosers: readStringList(state?.lastLosers),
    drinkChains: readDrinkChains(state?.drinkChains),
    lastGameResult: typeof state?.lastGameResult === "string" ? state.lastGameResult : "",
    wheelLanded: readWheelLanded(state?.wheelLanded),
    isBettingRound: readServerBettingFlag(state?.isBettingRound),
    bettingPot: readNumber(state?.bettingPot),
    bettingRefunded: state?.bettingRefunded === true,
    readyCount: typeof state?.readyCount === "number" ? state.readyCount : null,
    connectedCount: typeof state?.connectedCount === "number" ? state.connectedCount : null,
  };
}

function holdGameOver(room: { reconnection?: { enabled: boolean } } | null, payload: GameOverPayload) {
  if (currentMatchKind() === "online") noteOnlineMatchCompleted();
  gameOverActive = true;
  gameOverPayload = mergeGameOver(gameOverPayload, payload);
  lobbyReturnRouted = false;
  if (gameOverShownAtMs == null) gameOverShownAtMs = Date.now();
  if (room?.reconnection) {
    room.reconnection.enabled = false;
  }
  store.dispatch(setGameOver(gameOverPayload));
  openPodium();
}

function openPodium() {
  if (podiumRouted) return;
  podiumRouted = true;
  import('expo-router').then(({ router }) => {
    forwardReplace(router, '/podium');
  });
}

function readProgress(state: any) {
  const hasLength = typeof state?.totalRounds === "number";
  return {
    phase: typeof state?.phase === "string" ? state.phase : store.getState().lobby.gamePhase,
    roundCount: typeof state?.roundCount === "number" ? state.roundCount : undefined,
    totalRounds: hasLength ? state.totalRounds : undefined,
    matchLengthSupported: hasLength,
  };
}

function readHostPlayerId(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readGameOver(state: any): GameOverPayload {
  return {
    roundCount: Number(state?.roundCount) || 0,
    totalRounds: Number(state?.totalRounds) || DEFAULT_TOTAL_ROUNDS,
    podium: normalizePodium(state?.podium),
    // Appended after the fields current builds already decode: standings, then hostPlayerId.
    standings: normalizeStandings(state?.standings),
    hostPlayerId: readHostPlayerId(state?.hostPlayerId),
  };
}

export const colyseusService = {
  get room() {
    return currentRoom;
  },
  get practiceRoom() {
    return practiceRoom;
  },

  async connectAsHost(playerName: string) {
    try {
      clearGameOverHandoff();
      store.dispatch(clearServerShutdownNotice());
      rememberMatchKind("party");
      intentionalLeave = false;
      resetRosterWatch();
      roomListenGeneration += 1;
      currentRoom = await getClient().create("lobby", { name: playerName });
      this.setupRoomListeners(currentRoom);
      return currentRoom?.roomId;
    } catch (e: any) {
      console.error("Host Error:", e?.message || e?.name || e);
      throw e;
    }
  },

  async connectAsJoin(roomId: string, playerName: string) {
    try {
      clearGameOverHandoff();
      store.dispatch(clearServerShutdownNotice());
      rememberMatchKind("party");
      intentionalLeave = false;
      resetRosterWatch();
      roomListenGeneration += 1;
      currentRoom = await getClient().joinById(roomId, { name: playerName });
      this.setupRoomListeners(currentRoom);
      return currentRoom?.roomId;
    } catch (e: any) {
      console.error("Join Error:", e?.message || e?.name || e);
      throw e;
    }
  },

  /**
   * Join or create a public online lobby. The verified profile name is applied
   * after the seat list arrives; client-supplied names are ignored by the server.
   */
  async connectOnline(accessToken: string) {
    try {
      await onlineJoinLifecycle.waitUntilIdle();
      if (onlineJoinLifecycle.activeRoom() && currentRoom && store.getState().lobby.matchKind === "online") {
        return currentRoom.roomId;
      }
      clearGameOverHandoff();
      store.dispatch(clearServerShutdownNotice());
      rememberMatchKind("online");
      store.dispatch(setCountdownCancelReason(null));
      store.dispatch(setStartsAt(0));
      store.dispatch(clearOnlineExit());
      store.dispatch(setReconnecting(false));
      resetRosterWatch();
      pendingIdleKick = null;
      matchEndedEarly = false;
      intentionalLeave = false;
      roomListenGeneration += 1;
      const client = getClient();
      client.auth.token = accessToken;
      const joined = await onlineJoinLifecycle.join(() =>
        client.joinOrCreate(ONLINE_ROOM_NAME, buildOnlineJoinOptions(accessToken)),
      );
      if (!joined) {
        return null;
      }
      const adopted = joined as Room;
      const alreadyListening = currentRoom === adopted;
      currentRoom = adopted;
      if (!alreadyListening) {
        noteOnlineQueueJoined();
        this.setupRoomListeners(currentRoom);
      }
      this.syncPlayersState(currentRoom);
      this.syncLocalOnlineName(currentRoom);
      return currentRoom?.roomId;
    } catch (e: any) {
      if (!currentRoom && !onlineJoinLifecycle.activeRoom()) {
        store.dispatch(setMatchKind(null));
        lastMatchKind = null;
      }
      console.error("Online Join Error:", e?.message || e?.name || e);
      throw e;
    }
  },

  disconnect() {
    const lobby = store.getState().lobby;
    noteOnlineMatchLeftEarly({
      matchKind: lobby.matchKind ?? lastMatchKind,
      phase: lobby.gamePhase,
      gameOver: gameOverActive || lobby.gamePhase === "gameover",
    });
    resetOnlineAnalyticsSession();
    endWheelHold();
    clearDevAckTimer();
    clearGameOverHandoff();
    intentionalLeave = true;
    pendingIdleKick = null;
    matchEndedEarly = false;
    resetRosterWatch();
    store.dispatch(setReconnecting(false));
    store.dispatch(clearOnlineExit());
    const consented = currentMatchKind() === "online";
    const room = currentRoom;
    const onlineRoom = onlineJoinLifecycle.activeRoom();
    currentRoom = null;
    // Abandon an in-flight joinOrCreate even when the seat has not landed yet.
    // The stale room is left as soon as it resolves and is never stored.
    void onlineJoinLifecycle.leave();
    if (room && room !== onlineRoom) {
      room.reconnection.enabled = false;
      room.leave(consented);
    }
    store.dispatch(resetMatch());
  },

  /**
   * Host fallback when the room is already gone, or an older server never
   * leaves Game Over. Clears the podium snapshot and returns to Host & Join.
   */
  leaveAfterGameOver() {
    resetOnlineAnalyticsSession();
    endWheelHold();
    clearGameOverHandoff();
    intentionalLeave = true;
    resetRosterWatch();
    store.dispatch(setReconnecting(false));
    const room = currentRoom;
    currentRoom = null;
    if (room) {
      room.reconnection.enabled = false;
      try {
        room.leave(true);
      } catch (error) {
        console.log("[Colyseus] Leave after game over:", error);
      }
    }
    onlineJoinLifecycle.release(room);
    store.dispatch(resetMatch());
  },

  get returnToLobbyPending() {
    return returnPending;
  },

  get gameOverShownAt() {
    return gameOverShownAtMs;
  },

  /** Records the first moment Game Over is on screen. Later calls keep that instant. */
  noteGameOverShown() {
    if (gameOverShownAtMs == null) gameOverShownAtMs = Date.now();
  },

  /**
   * Host pressed BACK TO LOBBY.
   * Sends `return_to_lobby` with no payload, or leaves for Host & Join when
   * this client has no room. A non-host press does nothing.
   */
  requestReturnToLobby(): "pending" | "left" | "idle" {
    const room = currentRoom;
    const roomPhase = (room?.state as { phase?: unknown } | undefined)?.phase;
    const phase =
      typeof roomPhase === "string"
        ? roomPhase
        : store.getState().lobby.gamePhase;
    const decision = decideHomePress({
      hasRoom: room != null,
      phase,
      pending: returnPending,
      isHost: currentPlayerIsHost(),
    });
    if (decision === "wait") return returnPending ? "pending" : "idle";
    if (decision === "leave") {
      leaveToHostJoin();
      return "left";
    }
    if (!room) return "idle";
    returnPending = true;
    try {
      room.send(RETURN_TO_LOBBY_MESSAGE);
    } catch (error) {
      console.log("[Colyseus] return_to_lobby:", error);
    }
    armReturnFallback();
    return "pending";
  },

  /**
   * Non-host LEAVE after Game Over has been up for NON_HOST_LEAVE_MS.
   * A normal room leave: this client only. Does not send `return_to_lobby`.
   */
  leaveGameOverAlone() {
    const action = decideNonHostLeave({
      isHost: currentPlayerIsHost(),
      gameOverAtMs: gameOverShownAtMs,
      nowMs: Date.now(),
    });
    if (action !== "leave-self") return;
    routeToHostJoin();
    this.disconnect();
  },

  sendSetRounds(rounds: number) {
    if (!matchLengthSupported || !currentRoom) return;
    currentRoom.send("set_rounds", { rounds });
  },

  sendReady(isReady: boolean) {
    if (store.getState().lobby.wheelHold) return;
    if (currentRoom) {
      currentRoom.send("ready", { isReady });
    }
  },

  sendGameAction(message: any) {
    if (currentRoom) {
      currentRoom.send("game_action", message);
    }
  },

  sendDevStart(type: string, category: string, players: string[]) {
    if (!currentRoom) {
      reportDevCommandNotSent(DEV_START_WHEEL);
      return;
    }
    currentRoom.send(DEV_START_WHEEL, devStartWheelMessage(type, category, players));
    armDevAck({ command: DEV_START_WHEEL, cardsBefore: [], playerName: "" });
  },

  sendDevAwardCard(targetPlayerId: string, cardId: string) {
    if (!currentRoom) {
      reportDevCommandNotSent(DEV_AWARD_CARD);
      return;
    }
    const seated = roomPlayer(currentRoom, targetPlayerId);
    const playerName = typeof seated?.name === "string" && seated.name.trim()
      ? seated.name.trim()
      : "player";
    currentRoom.send(DEV_AWARD_CARD, devAwardCardMessage(targetPlayerId, cardId));
    armDevAck({
      command: DEV_AWARD_CARD,
      cardId,
      targetPlayerId,
      cardsBefore: readCardList(seated?.cards),
      playerName,
    });
  },

  sendDevForceBetting() {
    if (!currentRoom) {
      reportDevCommandNotSent(DEV_FORCE_BETTING);
      return;
    }
    currentRoom.send(DEV_FORCE_BETTING);
    armDevAck({ command: DEV_FORCE_BETTING, cardsBefore: [], playerName: "" });
  },

  setupRoomListeners(room: any) {
    const listenGeneration = roomListenGeneration;
    store.dispatch(setRoomId(room.id || room.roomId));
    store.dispatch(setSessionId(typeof room?.sessionId === "string" ? room.sessionId : ""));

    room.onMessage("CardUsedEvent", (event: CardUsedEvent) => {
      console.log(`[SpecialtyCard] CardUsedEvent:`, event);
      if (event.cardId === "RESPIN" || event.cardId === "WILD CARD") {
        this.leavePractice();
        beginWheelHold(event.cardId);
      }
      store.dispatch(setCardAnnouncement({
        cardId: event.cardId ?? "",
        playerName: event.playerName ?? "",
        message: event.message || event.description || "",
        targetName: event.targetName,
        targetPlayerId: event.targetPlayerId,
        drinkCount: event.drinkCount,
        drinksToPass: event.drinksToPass,
        deflections: event.deflections,
        timestamp: Date.now(),
        forcedBattleRoyale: event.forcedBattleRoyale === true,
      }));
    });

    room.onMessage("BettingRoundEvent", (event: any) => {
      console.log(`[Betting] BettingRoundEvent:`, event);
      store.dispatch(setBettingRound(readBettingRound(event)));
    });

    room.onMessage(DEV_FORCE_BETTING_RESULT, (payload: unknown) => {
      noteDevForceBettingResult(payload);
    });

    room.onMessage("BettingPayoutEvent", (event: any) => {
      console.log(`[Betting] BettingPayoutEvent:`, event);
      store.dispatch(setBettingPayout(readBettingPayout(event)));
    });

    room.onMessage("CardAwardedEvent", (event: any) => {
      console.log(`[SpecialtyCard] CardAwardedEvent:`, event);
      const earnedRound =
        typeof event.earnedRound === "number" && Number.isFinite(event.earnedRound)
          ? event.earnedRound
          : undefined;
      store.dispatch(setPendingCardAward({
        cardId: event.cardId,
        reason: event.reason,
        message: event.message,
        earnedRound,
      }));
    });

    room.onMessage("CardErrorEvent", (event: any) => {
      console.log(`[SpecialtyCard] CardErrorEvent:`, event);
      if (!event || event.code !== "earned_this_round") return;
      const message =
        typeof event.message === "string" && event.message.trim()
          ? event.message
          : EARNED_THIS_ROUND_MESSAGE;
      store.dispatch(setCardError({
        cardId: typeof event.cardId === "string" ? event.cardId : "",
        code: "earned_this_round",
        message,
        earnedRound:
          typeof event.earnedRound === "number" && Number.isFinite(event.earnedRound)
            ? event.earnedRound
            : undefined,
      }));
    });

    room.onMessage("GameOverEvent", (event: any) => {
      console.log(`[Colyseus] GameOverEvent:`, event);
      holdGameOver(room, {
        roundCount: Number(event?.roundCount) || 0,
        totalRounds: Number(event?.totalRounds) || DEFAULT_TOTAL_ROUNDS,
        podium: normalizePodium(event?.podium),
        standings: normalizeStandings(event?.standings),
        hostPlayerId: readHostPlayerId(event?.hostPlayerId),
      });
    });

    room.onMessage("SpinWheelEvent", (event: any) => {
      console.log(`[SpecialtyCard] SpinWheelEvent:`, event);
      this.leavePractice();
      if (event.type) store.dispatch(setGameType(event.type));
      if (event.category) store.dispatch(setGameCategory(event.category));
      if (event.selectedPlayers) store.dispatch(setSelectedPlayers(event.selectedPlayers));
      store.dispatch(incrementSpinCount());
      endWheelHold();
      noteDevWheelStarted();
    });

    room.onMessage(SERVER_SHUTTING_DOWN, (payload: unknown) => {
      console.log(`[Colyseus] ${SERVER_SHUTTING_DOWN}:`, payload);
      noteServerShuttingDown(room, payload);
    });

    room.onMessage(COUNTDOWN_CANCELLED_EVENT, (payload: unknown) => {
      const reason = readCountdownCancelReason(payload);
      store.dispatch(setStartsAt(0));
      store.dispatch(setCountdownCancelReason(reason));
      const copy = countdownCancelledCopy(reason);
      if (copy) store.dispatch(pushOnlineToast(copy));
    });

    room.onMessage(IDLE_KICK_EVENT, (payload: unknown) => {
      noteIdleKick(payload);
    });

    room.onMessage("LobbyError", (event: { code?: string; message?: string }) => {
      const code = typeof event?.code === "string" ? event.code : "";
      if (!code) return;
      const rawMessage = typeof event.message === "string" ? event.message : undefined;
      const message = isRoundsErrorCode(code)
        ? roundsErrorMessage(code, rawMessage)
        : rawMessage?.trim()
          ? rawMessage
          : code === "NOT_ENOUGH_PLAYERS"
            ? "At least 2 players are required to start."
            : "The room could not continue.";
      store.dispatch(setLobbyError({ code, message }));
      noteDevRejection(message);
    });

    room.state.players?.onAdd?.((player: any, sessionId: string) => {
      player.onChange(() => {
        this.syncPlayersState(room);
      });
    });

    room.onStateChange((state: any) => {
      const progress = readProgress(state);
      const phase = typeof state?.phase === "string" ? state.phase : "";
      const patchEffect = gameOverPatchEffect({
        trackingGameOver: gameOverActive,
        nextPhase: phase,
        hasRoom: currentRoom === room,
      });
      if (patchEffect === "sync-seats") {
        holdGameOver(room, readGameOver(state));
        // isHost can move while the podium is up. Do not replace the route.
        this.syncPlayersState(room);
        cancelReturnIfHostLost();
        return;
      } else if (patchEffect === "enter-lobby") {
        // Navigate on phase === "lobby" even when isReady is still true.
        const patch = buildReturnPatch(state);
        releaseGameOverForLobby(room);
        store.dispatch(acceptReturnToLobby(patch));
        this.leavePractice();
        routeToWaitingLobby();
      }

      import('react-redux').then(({ batch }) => {
        // Game over was already written from this patch or from GameOverEvent.
        // A second copy of the same podium would render the screen again.
        // Seat sync above is the only game-over write; the lobby return
        // cleared the hold so the ready-clear patch still applies.
        if (gameOverActive) return;
        // A patch can resolve after the socket is already gone.
        if (currentRoom !== room) return;
        batch(() => {
          if (currentRoom !== room) return;
          if (progress.matchLengthSupported) matchLengthSupported = true;
          store.dispatch(applyRoomProgress(progress));
          store.dispatch(setWheelLanded(readWheelLanded(state.wheelLanded)));
          store.dispatch(setStartsAt(typeof state.startsAt === "number" ? state.startsAt : 0));
          store.dispatch(setTimer(state.timer));
          store.dispatch(setGameType(state.currentGameType));
          store.dispatch(setGameCategory(state.currentCategory));
          const podium = normalizePodium(state.podium);
          store.dispatch(setPodium(podium));

          if (state.selectedPlayers) {
            store.dispatch(setSelectedPlayers(state.selectedPlayers.toArray()));
          }
          if (state.lastWinners) {
            store.dispatch(setLastWinners(state.lastWinners.toArray()));
          }
          if (state.lastLosers) {
            store.dispatch(setLastLosers(state.lastLosers.toArray()));
          }
          store.dispatch(setDrinkChains(readDrinkChains(state.drinkChains)));
          if (state.lastGameResult !== undefined) {
            store.dispatch(setLastGameResult(state.lastGameResult));
          }
          store.dispatch(setBettingState({
            isBettingRound: readServerBettingFlag(state.isBettingRound),
            bettingPot: readNumber(state.bettingPot),
            bettingRefunded: state.bettingRefunded === true,
            phase: typeof state.phase === "string" ? state.phase : "",
          }));
          if (typeof state.readyCount === "number") {
            store.dispatch(setReadyCount(state.readyCount));
          }
          if (typeof state.connectedCount === "number") {
            store.dispatch(setConnectedCount(state.connectedCount));
          }

          const notice = store.getState().lobby.lobbyError;
          if (notice?.code === "NOT_ENOUGH_PLAYERS") {
            const enough =
              typeof state.connectedCount === "number" && state.connectedCount >= 2;
            const leftReadyGate = state.phase !== "lobby" && state.phase !== "chart";
            if (enough || leftReadyGate) {
              store.dispatch(clearLobbyError());
            }
          }

          this.syncPlayersState(room);
          if (currentMatchKind() === "online") {
            const seats = seatsFromState(state);
            noteOnlineLobbyRoster(seats);
            noteOnlinePhase({
              phase: typeof state?.phase === "string" ? state.phase : progress.phase,
              lobbySize: connectedLobbySize(seats),
            });
          }
          maybeEndOnlineMatchEarly(room);
        });
      });
    });

    if (room.state) {
      // The join handshake can deliver ROOM_STATE before this listener exists.
      const progress = readProgress(room.state);
      if (progress.matchLengthSupported) matchLengthSupported = true;
      store.dispatch(applyRoomProgress(progress));
      store.dispatch(setWheelLanded(readWheelLanded(room.state.wheelLanded)));
      store.dispatch(setStartsAt(typeof room.state.startsAt === "number" ? room.state.startsAt : 0));
    }

    room.onDrop(() => {
      if (gameOverActive) return;
      if (currentMatchKind() !== "online") return;
      if (room.reconnection && room.reconnection.enabled === false) return;
      store.dispatch(setReconnecting(true));
    });

    room.onReconnect(() => {
      store.dispatch(setReconnecting(false));
    });

    room.onError((code: number, message?: string) => {
      if (gameOverActive) {
        console.log(`[Colyseus] Game over socket closed (${code})`);
        return;
      }
      console.log(`[Colyseus] Error ${code}: ${message || ""}`);
    });

    room.onLeave((code: number, reason?: string) => {
      if (listenGeneration !== roomListenGeneration) return;
      console.log(`[Colyseus] Disconnected with code: ${code}`);
      currentRoom = null;
      onlineJoinLifecycle.release(room);
      clearDevAckTimer();
      endWheelHold();
      store.dispatch(setReconnecting(false));
      const shuttingDown = serverShutdownActive;
      serverShutdownActive = false;
      const kind = currentMatchKind();
      const idle = !!pendingIdleKick || isIdleKickLeave(code, reason);
      const action = decideOnlineLeave({
        matchKind: kind,
        gameOver: gameOverActive && !shuttingDown,
        intentional: intentionalLeave,
        idleKick: idle,
        code,
        reason,
        matchEndedEarly,
      });
      intentionalLeave = false;
      resetRosterWatch();

      if (action === "keep-game-over") {
        // openPodium already opened the podium. Replacing it again remounts the screen.
        if (gameOverPayload) {
          store.dispatch(setGameOver(gameOverPayload));
        } else {
          store.dispatch(setGamePhase("gameover"));
        }
        return;
      }

      if (action === "idle-kick") {
        noteOnlineReadyTimeoutKick();
        resetOnlineAnalyticsSession();
        const notice = pendingIdleKick;
        pendingIdleKick = null;
        matchEndedEarly = false;
        store.dispatch(setOnlineExit({
          kind: "idle-kick",
          message: notice?.message || IDLE_KICK_TITLE,
        }));
        store.dispatch(resetMatch());
        lastMatchKind = null;
        routeToOnlineExit(SINGLE_KICKED_ROUTE);
        return;
      }

      if (action === "match-ended") {
        resetOnlineAnalyticsSession();
        pendingIdleKick = null;
        matchEndedEarly = false;
        store.dispatch(setOnlineExit({ kind: "match-ended", message: MATCH_ENDED_BODY }));
        store.dispatch(resetMatch());
        lastMatchKind = null;
        routeToOnlineExit(SINGLE_MATCH_ENDED_ROUTE);
        return;
      }

      if (action === "seat-expired") {
        resetOnlineAnalyticsSession();
        pendingIdleKick = null;
        matchEndedEarly = false;
        store.dispatch(setOnlineExit({ kind: "seat-expired", message: SEAT_EXPIRED_TITLE }));
        store.dispatch(resetMatch());
        lastMatchKind = null;
        routeToOnlineExit(SINGLE_REMOVED_ROUTE);
        return;
      }

      pendingIdleKick = null;
      matchEndedEarly = false;
      resetOnlineAnalyticsSession();
      const exitRoute = matchExitRoute(kind);
      store.dispatch(resetMatch());
      lastMatchKind = null;

      // Imperative routing when the connection dies.
      // Online matches return to the hub. Party matches return to Mode Select.
      // A shutdown notice stays in the store so home can still explain the drop.
      // Matchmaking back / hardware back / practice already claimed this exit;
      // a second replace would slide Play Online in again.
      if (exitRoute === SINGLE_HOME_ROUTE) {
        if (!claimMatchmakingExit()) return;
        import('expo-router').then(({ router }) => {
          setPendingReplaceAnimation("pop");
          router.dismissTo(exitRoute as never);
        });
        return;
      }
      import('expo-router').then(({ router }) => {
        exitTo(router, exitRoute);
      });
    });
  },

  useCard(cardId: string, payload?: any) {
    if (currentRoom) {
      currentRoom.send("use_card", { cardId, ...payload });
    }
  },

  discardCard(cardIndexOrId: number | string) {
    if (currentRoom) {
      if (typeof cardIndexOrId === "number") {
        currentRoom.send("discard_card", { cardIndex: cardIndexOrId });
      } else {
        currentRoom.send("discard_card", { cardId: cardIndexOrId });
      }
    }
  },

  syncPlayersState(room: any) {
    const players = seatsFromState(room.state ?? {});
    store.dispatch(setPlayers(players));
    this.syncLocalOnlineName(room);
    maybeToastRoster(players);
    if (currentMatchKind() === "online") {
      noteOnlineLobbyRoster(players);
    }
  },

  noteRequeueCooldown(cooldownUntil: number) {
    store.dispatch(setRequeueCooldownUntil(cooldownUntil));
  },

  playAgainOnline() {
    this.leaveAfterGameOver();
    store.dispatch(clearOnlineExit());
  },

  syncLocalOnlineName(room: { sessionId?: string; state?: any } | null) {
    if (currentMatchKind() !== "online") return;
    const sessionId = typeof room?.sessionId === "string" ? room.sessionId : store.getState().lobby.sessionId;
    const players = seatsFromState(room?.state ?? {});
    const me = findLocalPlayer(players, sessionId, store.getState().lobby.playerName);
    if (me?.name) store.dispatch(setPlayerName(me.name));
  },

  async joinPractice(category: string, playerName: string) {
    try {
      practiceRoom = await getClient().create("practice_room", { category, name: playerName });
      this.setupPracticeRoomListeners(practiceRoom);
      return practiceRoom?.roomId;
    } catch (e: any) {
      console.error("Practice Join Error:", e?.message || e?.name || e);
      throw e;
    }
  },

  leavePractice() {
    if (practiceRoom) {
      practiceRoom.leave();
      practiceRoom = null;
      store.dispatch(setPracticeState(null));
    }
  },

  sendPracticeGameAction(message: any) {
    if (practiceRoom) {
      practiceRoom.send("action", message);
    }
  },

  setupPracticeRoomListeners(room: any) {
    const updatePracticeState = (state: any) => {
      const playersArray: any[] = [];
      state.players?.forEach((player: any) => {
        playersArray.push({
          id: player.id,
          name: player.name,
          gameScore: player.gameScore || 0,
          gameData: player.gameData || "",
        });
      });
      
      store.dispatch(setPracticeState({
        phase: state.phase,
        timer: state.timer,
        players: playersArray,
      }));
    };

    room.state.players?.onAdd?.((player: any) => {
      player.onChange(() => updatePracticeState(room.state));
    });

    room.onStateChange((state: any) => {
      updatePracticeState(state);
    });

    room.onMessage(SERVER_SHUTTING_DOWN, (payload: unknown) => {
      console.log(`[Colyseus] practice ${SERVER_SHUTTING_DOWN}:`, payload);
      noteServerShuttingDown(room, payload);
    });

    room.onLeave(() => {
      practiceRoom = null;
      store.dispatch(setPracticeState(null));
    });
  }
};
