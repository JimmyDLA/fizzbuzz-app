import {
  CONSENTED_LEAVE_CODE,
  FAILED_TO_RECONNECT_CODE,
  IDLE_KICK_TITLE,
  LONG_WAIT_MS,
  ONLINE_IDLE_KICK_CODE,
  ONLINE_STARTING_SCORE,
  READY_DEADLINE_URGENT_MS,
  cooldownRemainingMs,
  decideEarlyMatchEnd,
  decideOnlineLeave,
  diffRosterToasts,
  formatCooldownClock,
  formatCooldownCountdown,
  formatReadyDeadline,
  isIdleKickLeave,
  isLongWait,
  isReadyDeadlineUrgent,
  isSeatExpiredLeave,
  onlineMatchHasScores,
  parseReportCooldown,
  parseRequeueCooldown,
  REPORT_COOLDOWN_CODE,
  REPORT_COOLDOWN_MESSAGE,
  playerJoinedToast,
  playerLeftToast,
  podiumFromStandings,
  readIdleKick,
  readyDeadlineRemainingMs,
  shouldShowOnlineReconnectBanner,
  shouldShowReadyDeadline,
  standingsFromPlayers,
} from "./onlineEdgeCases";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) throw new Error(`${label}: expected ${right}, got ${left}`);
}

export function runOnlineEdgeCaseTests(): void {
  const now = 1_700_000_000_000;

  assertEqual(readyDeadlineRemainingMs(now + 45_000, now), 45_000, "full 45s ready window");
  assertEqual(readyDeadlineRemainingMs(now + 10_000, now), 10_000, "ten seconds remain");
  assertEqual(readyDeadlineRemainingMs(now, now), 0, "deadline at now is expired");
  assertEqual(readyDeadlineRemainingMs(0, now), 0, "paused or ready deadline is idle");
  assertEqual(formatReadyDeadline(45_000), "0:45", "formats a full ready window");
  assertEqual(formatReadyDeadline(9_100), "0:10", "ceil keeps 10s until a full second elapses");
  assertEqual(formatReadyDeadline(9_000), "0:09", "nine seconds formats with a pad");
  assertEqual(formatReadyDeadline(0), "0:00", "expired deadline formats as zero");
  assertEqual(isReadyDeadlineUrgent(READY_DEADLINE_URGENT_MS), true, "exactly 10s is urgent");
  assertEqual(isReadyDeadlineUrgent(READY_DEADLINE_URGENT_MS + 1), false, "just over 10s is not urgent");
  assertEqual(isReadyDeadlineUrgent(1), true, "last millisecond is urgent");
  assertEqual(isReadyDeadlineUrgent(0), false, "expired deadline is not urgent");
  assertEqual(
    shouldShowReadyDeadline({ isReady: false, isConnected: true, readyDeadlineAt: now + 20_000 }),
    true,
    "non-ready connected player shows a timer",
  );
  assertEqual(
    shouldShowReadyDeadline({ isReady: true, readyDeadlineAt: now + 20_000 }),
    false,
    "ready player hides the timer",
  );
  assertEqual(
    shouldShowReadyDeadline({ isReady: false, readyDeadlineAt: 0 }),
    false,
    "paused deadline stays hidden",
  );

  const idle = readIdleKick({
    reason: "idle",
    message: IDLE_KICK_TITLE,
    cooldownUntil: null,
    remainingMs: 0,
  });
  assertEqual(idle?.message, IDLE_KICK_TITLE, "idle kick message");
  assertEqual(idle?.remainingMs, 0, "first idle kick has no cooldown");
  const cooled = readIdleKick({
    reason: "idle",
    message: IDLE_KICK_TITLE,
    cooldownUntil: now + 272_000,
    remainingMs: 272_000,
  });
  assertEqual(cooled?.cooldownUntil, now + 272_000, "idle kick cooldownUntil");
  assertEqual(cooled?.remainingMs, 272_000, "idle kick remainingMs");
  assertEqual(readIdleKick(null), null, "missing idle payload");
  assertEqual(isIdleKickLeave(ONLINE_IDLE_KICK_CODE, "idle"), true, "4011 is an idle kick");
  assertEqual(isIdleKickLeave(4000, "idle"), true, "idle reason is an idle kick");
  assertEqual(isIdleKickLeave(4000, ""), false, "consented leave is not idle");

  const parsed = parseRequeueCooldown(
    new Error("REQUEUE_COOLDOWN: You're on a short cooldown for not readying up. Try again in 4m 32s. remainingMs=272000 cooldownUntil=1700000272000"),
    now,
  );
  assertEqual(parsed?.remainingMs, 272_000, "join rejection remainingMs");
  assertEqual(parsed?.cooldownUntil, 1_700_000_272_000, "join rejection cooldownUntil");
  assertEqual(parseRequeueCooldown(new Error("USER_BANNED: nope"), now), null, "other join errors are not cooldowns");
  const reportCooldown = parseReportCooldown(
    new Error(
      `${REPORT_COOLDOWN_CODE}: ${REPORT_COOLDOWN_MESSAGE} remainingMs=3600000 cooldownUntil=1700003600000 retryAfterSec=3600`,
    ),
    now,
  );
  assertEqual(reportCooldown?.remainingMs, 3_600_000, "report cooldown remainingMs");
  assertEqual(reportCooldown?.cooldownUntil, 1_700_003_600_000, "report cooldown cooldownUntil");
  assertEqual(
    parseReportCooldown({ code: REPORT_COOLDOWN_CODE, remainingMs: 120_000, retryAfterSec: 120 }, now)?.remainingMs,
    120_000,
    "report cooldown from error fields",
  );
  assertEqual(parseReportCooldown(new Error("REQUEUE_COOLDOWN: wait"), now), null, "requeue is not a report cooldown");
  assertEqual(parseRequeueCooldown(new Error(`${REPORT_COOLDOWN_CODE}: wait remainingMs=1000`), now), null, "report cooldown is not a requeue cooldown");
  assertEqual(cooldownRemainingMs(now + 272_000, now), 272_000, "cooldown remaining from until");
  assertEqual(cooldownRemainingMs(now - 1, now), 0, "expired cooldown is zero");
  assertEqual(formatCooldownClock(272_000), "4:32", "cooldown clock matches the ticket example");
  assertEqual(formatCooldownCountdown(272_000), "Try again in 4:32", "cooldown copy");
  assertEqual(formatCooldownCountdown(5_000), "Try again in 0:05", "sub-minute cooldown");

  assertEqual(LONG_WAIT_MS, 30_000, "long wait is 30 seconds");
  assertEqual(
    isLongWait({ playerCount: 2, waitingSinceMs: now, nowMs: now + 29_999 }),
    false,
    "under the long-wait threshold",
  );
  assertEqual(
    isLongWait({ playerCount: 2, waitingSinceMs: now, nowMs: now + 30_000 }),
    true,
    "long wait starts at 30 seconds",
  );
  assertEqual(
    isLongWait({ playerCount: 3, waitingSinceMs: now, nowMs: now + 60_000 }),
    false,
    "three players clears the long wait",
  );

  assertEqual(playerJoinedToast("Alex"), "Alex joined", "join toast");
  assertEqual(playerLeftToast("Alex"), "Alex left", "leave toast");
  assertDeepEqual(
    diffRosterToasts(null, [{ id: "a", name: "Alex" }]),
    [],
    "initial snapshot does not toast",
  );
  assertDeepEqual(
    diffRosterToasts(
      [{ id: "me", name: "Jimmy" }],
      [
        { id: "me", name: "Jimmy" },
        { id: "a", name: "Alex" },
      ],
      "me",
    ),
    ["Alex joined"],
    "later join toasts",
  );
  assertDeepEqual(
    diffRosterToasts(
      [
        { id: "me", name: "Jimmy" },
        { id: "a", name: "Alex" },
      ],
      [{ id: "me", name: "Jimmy" }],
      "me",
    ),
    ["Alex left"],
    "leave toasts",
  );
  assertDeepEqual(
    diffRosterToasts([{ id: "me", name: "Jimmy" }], [{ id: "me", name: "Jimmy" }], "me"),
    [],
    "unchanged roster is silent",
  );

  assertEqual(
    shouldShowOnlineReconnectBanner({ matchKind: "online", reconnecting: true, gameOver: false }),
    true,
    "online reconnect shows the banner",
  );
  assertEqual(
    shouldShowOnlineReconnectBanner({ matchKind: "online", reconnecting: true, gameOver: true }),
    false,
    "game over keeps reconnect disabled",
  );
  assertEqual(
    shouldShowOnlineReconnectBanner({ matchKind: "party", reconnecting: true, gameOver: false }),
    false,
    "party rooms skip the online banner",
  );
  assertEqual(
    isSeatExpiredLeave({ code: FAILED_TO_RECONNECT_CODE, intentional: false, gameOver: false }),
    true,
    "failed reconnect is seat expired",
  );
  assertEqual(
    isSeatExpiredLeave({ code: CONSENTED_LEAVE_CODE, intentional: true }),
    false,
    "intentional leave is not seat expired",
  );
  assertEqual(
    isSeatExpiredLeave({ code: ONLINE_IDLE_KICK_CODE, reason: "idle" }),
    false,
    "idle kick is not seat expired",
  );

  assertEqual(
    onlineMatchHasScores({ roundCount: 0, players: [{ score: ONLINE_STARTING_SCORE }] }),
    false,
    "fresh match has no scores yet",
  );
  assertEqual(onlineMatchHasScores({ roundCount: 1, players: [{ score: 5 }] }), true, "a finished round counts as scores");
  assertEqual(onlineMatchHasScores({ podium: [{ place: 1 }], players: [] }), true, "podium counts as scores");
  assertEqual(
    decideEarlyMatchEnd({ matchKind: "online", phase: "chart", seatedCount: 2, hasScores: false }),
    "match-ended",
    "too few players with no scores ends the match",
  );
  assertEqual(
    decideEarlyMatchEnd({ matchKind: "online", phase: "playing", seatedCount: 2, hasScores: true }),
    "podium",
    "too few players with scores shows the podium",
  );
  assertEqual(
    decideEarlyMatchEnd({ matchKind: "online", phase: "lobby", seatedCount: 2, hasScores: false }),
    "none",
    "ready-up under 3 is not an early match end",
  );
  assertEqual(
    decideEarlyMatchEnd({ matchKind: "party", phase: "chart", seatedCount: 1, hasScores: true }),
    "none",
    "party matches keep their own end rules",
  );

  assertEqual(
    decideOnlineLeave({
      matchKind: "online",
      gameOver: false,
      intentional: false,
      idleKick: true,
      code: ONLINE_IDLE_KICK_CODE,
    }),
    "idle-kick",
    "idle kick leave",
  );
  assertEqual(
    decideOnlineLeave({
      matchKind: "online",
      gameOver: false,
      intentional: false,
      idleKick: false,
      code: FAILED_TO_RECONNECT_CODE,
    }),
    "seat-expired",
    "reconnect failure leave",
  );
  assertEqual(
    decideOnlineLeave({
      matchKind: "online",
      gameOver: true,
      intentional: false,
      idleKick: false,
    }),
    "keep-game-over",
    "game over leave keeps the podium",
  );
  assertEqual(
    decideOnlineLeave({
      matchKind: "party",
      gameOver: false,
      intentional: false,
      idleKick: false,
      code: 1006,
    }),
    "exit-home",
    "party leave still exits home",
  );

  const standings = standingsFromPlayers([
    { id: "b", name: "Bea", score: 8 },
    { id: "a", name: "Ada", score: 11 },
    { id: "c", name: "Cal", score: 8 },
  ]);
  assertEqual(standings[0].sessionId, "a", "highest score is first");
  assertEqual(standings[1].place, 2, "tied second place");
  assertEqual(standings[1].tied, true, "tied flag");
  assertEqual(podiumFromStandings(standings).length, 3, "three seats fill the podium");
}

void runOnlineEdgeCaseTests();
