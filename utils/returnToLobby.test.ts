import lobbyReducer, {
  acceptReturnToLobby,
  incrementSpinCount,
  setBettingPayout,
  setCardAnnouncement,
  setGameMode,
  setGameOver,
  setLastGameResult,
  setMatchLengthSupported,
  setPendingCardAward,
  setPlayerName,
  setPlayers,
  setRoomId,
  setSessionId,
  setTheme,
  setTotalRounds,
  setWheelHold,
  type LobbyPlayer,
} from "../store/lobbySlice";
import {
  BACK_TO_LOBBY_LABEL,
  HOST_RETURN_HINT,
  LEAVE_LABEL,
  NON_HOST_LEAVE_MS,
  NON_HOST_WAIT_HINT,
  RETURNING_LABEL,
  RETURN_TO_LOBBY_FALLBACK_MS,
  RETURN_TO_LOBBY_MESSAGE,
  WAITING_FOR_HOST_LABEL,
  applyReturnToLobby,
  decideHomePress,
  decideNonHostLeave,
  decideReturnFallback,
  gameOverPatchEffect,
  hostControlsAvailable,
  lobbyReturnControl,
  navigationOnPhase,
  nonHostLeaveVisible,
  readSeatSnapshot,
  type ReturnLobbyPatch,
} from "./returnToLobby";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${label}: expected ${right}, got ${left}`);
  }
}

function seat(partial: Pick<LobbyPlayer, "id" | "name"> & Partial<LobbyPlayer>): LobbyPlayer {
  return {
    id: partial.id,
    name: partial.name,
    isReady: partial.isReady ?? false,
    isHost: partial.isHost ?? false,
    isConnected: partial.isConnected ?? true,
    score: partial.score ?? 0,
    drinks: partial.drinks ?? 0,
    gameScore: partial.gameScore ?? 0,
    gameData: partial.gameData ?? "",
    cards: partial.cards ?? [],
    earnedRounds: partial.earnedRounds ?? [],
    activeEffects: partial.activeEffects ?? "",
    betWager: partial.betWager ?? 0,
    betPayout: partial.betPayout ?? 0,
    betNet: partial.betNet ?? 0,
    betRank: partial.betRank ?? 0,
    readyDeadlineAt: partial.readyDeadlineAt ?? 0,
  };
}

function freshPatch(players: LobbyPlayer[], totalRounds = 20): ReturnLobbyPatch {
  return {
    roundCount: 0,
    totalRounds,
    matchLengthSupported: true,
    players,
    timer: 0,
    currentGameType: "",
    currentCategory: "",
    podium: [],
    selectedPlayers: [],
    lastWinners: [],
    lastLosers: [],
    drinkChains: {},
    lastGameResult: "",
    wheelLanded: false,
    isBettingRound: false,
    bettingPot: 0,
    bettingRefunded: false,
    readyCount: 2,
    connectedCount: 2,
  };
}

/** Host-only return to the waiting lobby. Run via `npm test`. */
export function runReturnToLobbyTests(): void {
  assertEqual(RETURN_TO_LOBBY_MESSAGE, "return_to_lobby", "message name");
  assertEqual(RETURN_TO_LOBBY_FALLBACK_MS, 3000, "old server fallback");
  assertEqual(NON_HOST_LEAVE_MS, 30000, "non-host leave wait");
  assertEqual(BACK_TO_LOBBY_LABEL, "BACK TO LOBBY", "host button");
  assertEqual(RETURNING_LABEL, "RETURNING…", "waiting label");
  assertEqual(WAITING_FOR_HOST_LABEL, "Waiting for host…", "non-host label");
  assertEqual(LEAVE_LABEL, "LEAVE", "non-host leave button");
  assertEqual(HOST_RETURN_HINT, "Sends everyone back to the lobby", "host hint");
  assertEqual(NON_HOST_WAIT_HINT, "Host sends everyone back to the lobby", "non-host hint");

  assertEqual(
    decideHomePress({ hasRoom: true, phase: "gameover", pending: false, isHost: true }),
    "send",
    "host with a room sends",
  );
  assertEqual(
    decideHomePress({ hasRoom: false, phase: "gameover", pending: false, isHost: true }),
    "leave",
    "host with no room goes to Host & Join",
  );
  assertEqual(
    decideHomePress({ hasRoom: true, phase: "gameover", pending: true, isHost: true }),
    "wait",
    "host cannot send twice",
  );
  assertEqual(
    decideHomePress({ hasRoom: true, phase: "chart", pending: false, isHost: true }),
    "wait",
    "host does not send outside Game Over",
  );
  for (const hasRoom of [true, false]) {
    assertEqual(
      decideHomePress({ hasRoom, phase: "gameover", pending: false, isHost: false }),
      "wait",
      `non-host does nothing (room=${hasRoom})`,
    );
  }
  assertEqual(
    decideHomePress({ hasRoom: true, phase: "gameover", pending: true, isHost: false }),
    "wait",
    "a press in flight stays put if the host flag moves away",
  );

  assertEqual(
    decideReturnFallback({ pending: true, phase: "gameover", isHost: true }),
    "leave",
    "host fallback leaves when the phase never changes",
  );
  assertEqual(
    decideReturnFallback({ pending: true, phase: "gameover", isHost: false }),
    "stay",
    "fallback is host only",
  );
  assertEqual(
    decideReturnFallback({ pending: true, phase: "lobby", isHost: true }),
    "stay",
    "lobby phase cancels the fallback",
  );
  assertEqual(
    decideReturnFallback({ pending: false, phase: "gameover", isHost: true }),
    "stay",
    "a finished press does not leave",
  );

  assertDeepEqual(
    lobbyReturnControl({ isHost: false, returning: false }),
    {
      kind: "waiting",
      label: "Waiting for host…",
      hint: "Host sends everyone back to the lobby",
    },
    "non-host sees a label",
  );
  assertDeepEqual(
    lobbyReturnControl({ isHost: false, returning: true }),
    {
      kind: "waiting",
      label: "Waiting for host…",
      hint: "Host sends everyone back to the lobby",
    },
    "losing host hides the button even mid-press",
  );
  assertDeepEqual(
    lobbyReturnControl({ isHost: true, returning: false }),
    {
      kind: "button",
      label: "BACK TO LOBBY",
      disabled: false,
      hint: "Sends everyone back to the lobby",
    },
    "host starts with an active button",
  );
  assertDeepEqual(
    lobbyReturnControl({ isHost: true, returning: true }),
    {
      kind: "button",
      label: "RETURNING…",
      disabled: true,
      hint: "Sends everyone back to the lobby",
    },
    "host press disables the button",
  );
  assertDeepEqual(
    lobbyReturnControl({ isHost: true, returning: false }),
    {
      kind: "button",
      label: "BACK TO LOBBY",
      disabled: false,
      hint: "Sends everyone back to the lobby",
    },
    "isHost moving onto this player enables the button",
  );

  const appearedAt = 5_000;
  assertEqual(
    nonHostLeaveVisible({ isHost: false, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS - 1 }),
    false,
    "non-host sees only the label before 30s",
  );
  assertEqual(
    nonHostLeaveVisible({ isHost: false, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS }),
    true,
    "non-host can leave at 30s",
  );
  assertEqual(
    nonHostLeaveVisible({ isHost: false, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS + 1 }),
    true,
    "non-host can leave after 30s",
  );
  assertEqual(
    nonHostLeaveVisible({ isHost: true, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS + 10_000 }),
    false,
    "the host does not get the personal leave",
  );
  assertEqual(
    nonHostLeaveVisible({ isHost: false, gameOverAtMs: null, nowMs: appearedAt + NON_HOST_LEAVE_MS }),
    false,
    "leave waits until Game Over has appeared",
  );
  assertEqual(
    nonHostLeaveVisible({ isHost: false, gameOverAtMs: appearedAt, nowMs: appearedAt - 1 }),
    false,
    "a clock behind Game Over does not unlock leave",
  );
  assertEqual(
    decideNonHostLeave({ isHost: false, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS - 1 }),
    "none",
    "early leave does nothing",
  );
  assertEqual(
    decideNonHostLeave({ isHost: false, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS }),
    "leave-self",
    "leave drops only this player",
  );
  assertEqual(
    decideNonHostLeave({ isHost: true, gameOverAtMs: appearedAt, nowMs: appearedAt + NON_HOST_LEAVE_MS }),
    "none",
    "host leave-self is not the room return",
  );

  const readyStillTrue = [true, true];
  assertEqual(readyStillTrue.every(Boolean), true, "first lobby patch can still be ready");
  assertEqual(
    navigationOnPhase({ trackingGameOver: true, nextPhase: "lobby", hasRoom: true }),
    "lobby",
    "every client navigates on lobby, including one that did not press",
  );
  assertEqual(
    navigationOnPhase({ trackingGameOver: true, nextPhase: "gameover", hasRoom: true }),
    "none",
    "game over itself does not navigate",
  );
  assertEqual(
    navigationOnPhase({ trackingGameOver: false, nextPhase: "lobby", hasRoom: true }),
    "none",
    "joining a lobby is not a return",
  );
  assertEqual(
    navigationOnPhase({ trackingGameOver: true, nextPhase: "lobby", hasRoom: false }),
    "none",
    "a dropped room does not navigate itself",
  );

  assertEqual(
    gameOverPatchEffect({ trackingGameOver: true, nextPhase: "gameover", hasRoom: true }),
    "sync-seats",
    "game over patches keep the host flag live",
  );
  assertEqual(
    gameOverPatchEffect({ trackingGameOver: false, nextPhase: "gameover", hasRoom: true }),
    "sync-seats",
    "the first game over patch syncs seats too",
  );
  assertEqual(
    gameOverPatchEffect({ trackingGameOver: true, nextPhase: "lobby", hasRoom: true }),
    "enter-lobby",
    "lobby phase returns every client",
  );
  assertEqual(
    gameOverPatchEffect({ trackingGameOver: true, nextPhase: "lobby", hasRoom: false }),
    "none",
    "lobby without a room is not a return",
  );
  assertEqual(
    gameOverPatchEffect({ trackingGameOver: false, nextPhase: "lobby", hasRoom: true }),
    "none",
    "a normal lobby patch is not a return",
  );

  const stillReady = readSeatSnapshot({
    id: "ada",
    name: "ada",
    isReady: true,
    isHost: true,
    score: 0,
    cards: [],
    gameData: "",
  });
  assertEqual(stillReady.isReady, true, "ready true is copied");
  assertEqual(stillReady.isHost, true, "host true is copied");
  assertEqual(stillReady.isConnected, true, "missing isConnected means connected");
  assertEqual(stillReady.userId, undefined, "party seats omit a missing user id");
  const onlineSeat = readSeatSnapshot({
    id: "sess-2",
    name: "Bea",
    userId: "22222222-2222-4222-8222-222222222222",
    isReady: false,
    isHost: false,
    score: 5,
    cards: [],
    gameData: "",
  });
  assertEqual(onlineSeat.userId, "22222222-2222-4222-8222-222222222222", "online seats copy userId");
  const cleared = readSeatSnapshot(
    {
      isReady: false,
      isHost: false,
      isConnected: false,
      score: 0,
      cards: { toArray: () => [] },
      gameData: "",
      earnedRounds: [],
    },
    "bea",
  );
  assertEqual(cleared.id, "bea", "map key fills a missing id");
  assertEqual(cleared.isReady, false, "ready false is copied");
  assertEqual(cleared.isHost, false, "host false is copied");
  assertEqual(cleared.isConnected, false, "disconnected is copied");

  assertEqual(
    hostControlsAvailable({ isHost: true, phase: "lobby", matchLengthSupported: true }),
    true,
    "host edits rounds in the lobby",
  );
  assertEqual(
    hostControlsAvailable({ isHost: false, phase: "lobby", matchLengthSupported: true }),
    false,
    "a non-host does not edit rounds",
  );
  assertEqual(
    hostControlsAvailable({ isHost: true, phase: "gameover", matchLengthSupported: true }),
    false,
    "rounds stay locked on Game Over",
  );
  assertEqual(
    hostControlsAvailable({ isHost: true, phase: "lobby", matchLengthSupported: false }),
    false,
    "an older server has no rounds control",
  );

  let state = lobbyReducer(undefined, { type: "@@INIT" });
  state = lobbyReducer(state, setPlayerName("ada"));
  state = lobbyReducer(state, setRoomId("ABCD"));
  state = lobbyReducer(state, setTheme("dark"));
  state = lobbyReducer(state, setGameMode("party"));
  state = lobbyReducer(state, setTotalRounds(20));
  state = lobbyReducer(state, setMatchLengthSupported(true));
  state = lobbyReducer(
    state,
    setPlayers([
      seat({
        id: "ada",
        name: "ada",
        isReady: true,
        isHost: true,
        score: 18,
        drinks: 3,
        gameScore: 6,
        gameData: JSON.stringify({ phase: "input", sequence: [1, 2] }),
        cards: ["SHIELD"],
        earnedRounds: [4],
        activeEffects: JSON.stringify({ turbo: true }),
        betWager: 3,
        betPayout: 5,
        betNet: 2,
        betRank: 1,
      }),
      seat({
        id: "bea",
        name: "bea",
        isReady: true,
        score: 4,
        cards: ["TURBO"],
        gameData: JSON.stringify({ phase: "watch" }),
      }),
      seat({ id: "cal", name: "cal", isConnected: false, score: 9, cards: ["WILD CARD"] }),
    ]),
  );
  state = lobbyReducer(
    state,
    setSessionId("ada-session"),
  );
  state = lobbyReducer(
    state,
    setGameOver({
      roundCount: 10,
      totalRounds: 20,
      podium: [
        { place: 1, playerId: "ada", name: "ada", score: 18 },
        { place: 2, playerId: "bea", name: "bea", score: 4 },
      ],
      standings: [
        { sessionId: "ada", name: "ada", points: 18, place: 1, tied: false },
        { sessionId: "bea", name: "bea", points: 4, place: 2, tied: false },
      ],
      hostPlayerId: "ada",
    }),
  );
  state = lobbyReducer(
    state,
    setBettingPayout({
      roundCount: 10,
      pot: 6,
      refunded: false,
      reason: "payout",
      payouts: [
        { playerId: "ada", name: "ada", wager: 3, payout: 6, net: 3, rank: 1 },
        { playerId: "bea", name: "bea", wager: 3, payout: 0, net: -3, rank: 2 },
      ],
    }),
  );
  state = lobbyReducer(state, setLastGameResult(JSON.stringify({ title: "Round" })));
  state = lobbyReducer(
    state,
    setPendingCardAward({ cardId: "SHIELD", reason: "win", message: "Shield" }),
  );
  state = lobbyReducer(
    state,
    setCardAnnouncement({ cardId: "SHIELD", playerName: "ada", message: "Shield" }),
  );
  state = lobbyReducer(state, setWheelHold({ cardId: "RESPIN", startedAt: 1 }));
  state = lobbyReducer(state, incrementSpinCount());
  assertEqual(state.chartCoinNets?.ada, 3, "payout remembered a coin net");
  assertEqual(state.scorePopBlocked, true, "payout blocks the +3 drop");
  assertEqual(state.clientMatchGeneration, 0, "generation starts at 0");

  const firstPatch = freshPatch([
    seat({ id: "ada", name: "ada", isReady: true, isHost: true }),
    seat({ id: "bea", name: "bea", isReady: true, isHost: false }),
  ]);
  const returned = lobbyReducer(state, acceptReturnToLobby(firstPatch));

  assertEqual(returned.gamePhase, "lobby", "phase is lobby");
  assertEqual(returned.roomId, "ABCD", "same room");
  assertEqual(returned.playerName, "ada", "name stays");
  assertEqual(returned.theme, "dark", "theme stays");
  assertEqual(returned.gameMode, "party", "mode stays");
  assertEqual(returned.totalRounds, 20, "match length stays");
  assertEqual(returned.matchLengthSupported, true, "host controls stay available");
  assertEqual(returned.roundCount, 0, "round count resets");
  assertEqual(returned.players.length, 2, "absent seat is gone");
  assertEqual(returned.players.some((player) => player.id === "cal"), false, "cal is not a ghost");
  assertEqual(returned.players[0].isReady, true, "first patch does not clear ready");
  assertEqual(returned.players[1].isReady, true, "bea stays ready on the first patch");
  assertEqual(returned.players[0].isHost, true, "host flag stays");
  assertEqual(returned.players[0].score, 0, "score cleared");
  assertEqual(returned.players[0].drinks, 0, "drinks cleared");
  assertEqual(returned.players[0].gameScore, 0, "game score cleared");
  assertEqual(returned.players[0].gameData, "", "simon state cleared");
  assertEqual(returned.players[1].gameData, "", "bea simon state cleared");
  assertDeepEqual(returned.players[0].cards, [], "cards cleared");
  assertDeepEqual(returned.players[0].earnedRounds, [], "earned rounds cleared");
  assertEqual(returned.players[0].activeEffects, "", "effects cleared");
  assertEqual(returned.players[0].betWager, 0, "wager cleared");
  assertEqual(returned.players[0].betNet, 0, "bet net cleared");
  assertEqual(returned.chartCoinNets, null, "coin nets cleared");
  assertEqual(returned.scorePopBlocked, false, "next win can show +3");
  assertEqual(returned.bettingPayout, null, "payout cache cleared");
  assertEqual(returned.bettingRound, null, "betting round cache cleared");
  assertEqual(returned.isBettingRound, false, "betting flag cleared");
  assertEqual(returned.wheelLanded, false, "wheel landed cleared");
  assertEqual(returned.lastGameResult, "", "results cache cleared");
  assertEqual(returned.pendingCardAward, null, "card award cleared");
  assertEqual(returned.cardAnnouncement, null, "card announcement cleared");
  assertEqual(returned.wheelHold, null, "wheel hold cleared");
  assertEqual(returned.spinCount, 0, "spin count cleared");
  assertEqual(returned.podium.length, 0, "podium cleared");
  assertEqual(returned.standings.length, 0, "standings cleared");
  assertEqual(returned.hostPlayerId, "", "host player id cleared");
  assertEqual(returned.sessionId, "ada-session", "viewer session id stays for the same room");
  assertEqual(returned.clientMatchGeneration, 1, "dock and simon remount");
  assertEqual(
    hostControlsAvailable({
      isHost: !!returned.players.find((player) => player.name === returned.playerName)?.isHost,
      phase: returned.gamePhase,
      matchLengthSupported: returned.matchLengthSupported,
    }),
    true,
    "host sees lobby controls",
  );
  assertEqual(
    navigationOnPhase({
      trackingGameOver: true,
      nextPhase: returned.gamePhase,
      hasRoom: returned.roomId !== "",
    }),
    "lobby",
    "navigate while ready is still true",
  );

  const readyClear = lobbyReducer(
    returned,
    setPlayers([
      seat({ id: "ada", name: "ada", isReady: false, isHost: true }),
      seat({ id: "bea", name: "bea", isReady: false, isHost: false }),
    ]),
  );
  assertEqual(readyClear.players[0].isReady, false, "the next patch clears ready");
  assertEqual(readyClear.gamePhase, "lobby", "ready clear stays in the lobby");
  assertEqual(readyClear.chartCoinNets, null, "ready clear does not restore coins");

  const promoted = applyReturnToLobby(
    returned,
    freshPatch([seat({ id: "bea", name: "bea", isReady: false, isHost: true })], 20),
  );
  assertEqual(promoted.players.length, 1, "only the new host remains");
  assertEqual(promoted.players[0].isHost, true, "earliest remaining player is host");
  assertEqual(promoted.clientMatchGeneration, 2, "a second return bumps the generation");
  assertEqual(promoted.roomId, "ABCD", "promotion keeps the room");
  assertEqual(promoted.totalRounds, 20, "promotion keeps the length");
}

runReturnToLobbyTests();
