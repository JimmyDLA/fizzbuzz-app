import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { BackHandler, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { HubBackdrop } from "../../components/online-hub/HubBackdrop";
import { MatchmakingPlayerCard } from "../../components/online-hub/MatchmakingPlayerCard";
import { PlayerModerationActions } from "../../components/moderation/PlayerModerationActions";
import { MatchmakingStatusCard } from "../../components/online-hub/MatchmakingStatusCard";
import { MatchmakingTopBar } from "../../components/online-hub/MatchmakingTopBar";
import { HardShadow, HUB_CYAN, HUB_EMERALD, HUB_YELLOW } from "../../components/online-hub/chrome";
import { RetroButton } from "../../components/RetroButton";
import { useHubTheme } from "../../hooks/useHubTheme";
import { useOnlineMatchmaking } from "../../hooks/useOnlineMatchmaking";
import { colyseusService } from "../../store/colyseusService";
import { RootState } from "../../store/store";
import { useOnlineNameMask } from "../../hooks/useOnlineNameMask";
import { findLocalPlayer } from "../../utils/localPlayer";
import {
  COUNTDOWN_TICK_MS,
  ONLINE_MAX_PLAYERS,
  ONLINE_MIN_PLAYERS,
  SIGN_IN_AGAIN_MESSAGE,
  SINGLE_HOME_RENAME_ROUTE,
  SINGLE_SIGN_IN_ROUTE,
  deriveMatchmakingStatus,
} from "../../utils/matchmaking";
import { dedupeLobbyPlayersByUserId } from "../../utils/onlineLobbyRoster";
import {
  claimMatchmakingExit,
  dismissMatchmakingToHome,
  resetMatchmakingExit,
} from "../../utils/matchmakingExitNavigation";
import { exitReplace, exitTo, forwardReplace } from "../../utils/screenTransitions";
import {
  REPORT_COOLDOWN_TITLE,
  SINGLE_PRACTICE_ROUTE,
  cooldownRemainingMs,
  formatCooldownCountdown,
  formatReadyDeadline,
  isLongWait,
  isReadyDeadlineUrgent,
  readyDeadlineRemainingMs,
  shouldShowReadyDeadline,
} from "../../utils/onlineEdgeCases";

export default function MatchmakingScreen() {
  const router = useRouter();
  const { joinState, retry } = useOnlineMatchmaking();
  const hub = useHubTheme();
  const {
    players,
    playerName,
    sessionId,
    gamePhase,
    startsAt,
    requeueCooldownUntil,
  } = useSelector((state: RootState) => state.lobby);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [waitingSinceMs, setWaitingSinceMs] = useState<number | null>(null);
  const roster = useMemo(
    () => dedupeLobbyPlayersByUserId(players, sessionId),
    [players, sessionId],
  );
  const myPlayer = findLocalPlayer(roster, sessionId, playerName);
  const { visibleName } = useOnlineNameMask();
  const isReady = !!myPlayer?.isReady;
  const connecting = joinState.status === "connecting";

  useEffect(() => {
    resetMatchmakingExit();
  }, []);

  const leaveLobby = () => {
    // Claim before disconnect so a synchronous Colyseus onLeave cannot also
    // dismiss or replace Play Online. dismissTo pops back to the home screen
    // that pushed Matchmaking instead of stacking a second /single/home.
    if (!claimMatchmakingExit()) {
      colyseusService.disconnect();
      return;
    }
    colyseusService.disconnect();
    dismissMatchmakingToHome(router);
  };

  const updateDisplayName = () => {
    if (!claimMatchmakingExit()) {
      colyseusService.disconnect();
      return;
    }
    colyseusService.disconnect();
    exitTo(router, SINGLE_HOME_RENAME_ROUTE);
  };

  const tryPractice = () => {
    if (!claimMatchmakingExit()) {
      colyseusService.disconnect();
      return;
    }
    colyseusService.disconnect();
    forwardReplace(router, SINGLE_PRACTICE_ROUTE);
  };

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leaveLobby();
      return true;
    });
    return () => subscription.remove();
    // leaveLobby closes over the current router; the handler always leaves the room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const playerCount = roster.filter((player) => player.isConnected !== false).length;
  const readyCount = roster.filter((player) => player.isConnected !== false && player.isReady).length;
  const anyDeadline = roster.some((player) =>
    shouldShowReadyDeadline({
      isReady: !!player.isReady,
      isConnected: player.isConnected,
      readyDeadlineAt: player.readyDeadlineAt ?? 0,
    }),
  );
  const cooldownUntil =
    joinState.status === "cooldown" ? joinState.cooldownUntil : requeueCooldownUntil;
  const cooldownLeft = cooldownRemainingMs(cooldownUntil, nowMs);

  useEffect(() => {
    if (
      startsAt <= 0 &&
      !anyDeadline &&
      cooldownLeft <= 0 &&
      waitingSinceMs == null &&
      joinState.status !== "cooldown"
    )
      return;
    const timer = setInterval(() => setNowMs(Date.now()), COUNTDOWN_TICK_MS);
    return () => clearInterval(timer);
  }, [startsAt, anyDeadline, cooldownLeft, waitingSinceMs, joinState.status]);

  useEffect(() => {
    if (joinState.status !== "joined") return;
    if (playerCount < ONLINE_MIN_PLAYERS) {
      setWaitingSinceMs((prev) => prev ?? Date.now());
      return;
    }
    setWaitingSinceMs(null);
  }, [joinState.status, playerCount]);

  useEffect(() => {
    if (gamePhase && gamePhase !== "lobby") {
      forwardReplace(router, "/chart");
    }
  }, [gamePhase, router]);

  const longWait = isLongWait({
    playerCount,
    waitingSinceMs,
    nowMs,
  });

  const status = useMemo(
    () =>
      deriveMatchmakingStatus({
        connecting,
        players: roster.map((player) => ({
          id: player.id,
          name: player.name,
          isReady: player.isReady,
          isConnected: player.isConnected,
        })),
        startsAt,
        nowMs,
        gamePhase,
        longWait,
      }),
    [connecting, gamePhase, longWait, nowMs, roster, startsAt],
  );

  const showRoster = joinState.status === "joined" || playerCount > 0;
  const localDeadlineMs = myPlayer
    ? readyDeadlineRemainingMs(myPlayer.readyDeadlineAt ?? 0, nowMs)
    : 0;
  const showLocalDeadline =
    !!myPlayer &&
    shouldShowReadyDeadline({
      isReady: !!myPlayer.isReady,
      isConnected: myPlayer.isConnected,
      readyDeadlineAt: myPlayer.readyDeadlineAt ?? 0,
    });
  const localUrgent = isReadyDeadlineUrgent(localDeadlineMs);

  if (joinState.status === "cooldown") {
    return (
      <HubBackdrop>
        <SafeAreaView style={{ flex: 1, paddingHorizontal: 16, justifyContent: "center" }} edges={["top", "bottom"]}>
          <HardShadow offset={6} radius={24}>
            <View
              style={{
                backgroundColor: hub.surface,
                borderWidth: 3,
                borderColor: hub.border,
                borderRadius: 24,
                padding: 24,
                alignItems: "center",
              }}
            >
              <Text className={`${hub.inkClass} font-black uppercase text-center`} style={{ fontSize: 22 }}>
                {joinState.kind === "report" ? REPORT_COOLDOWN_TITLE : "You were removed for not readying up"}
              </Text>
              <Text className={`${hub.inkClass} font-semibold text-center`} style={{ fontSize: 14, marginTop: 10 }}>
                {joinState.message}
              </Text>
              <Text className={`${hub.inkClass} font-black uppercase text-center`} style={{ fontSize: 16, marginTop: 16 }}>
                {formatCooldownCountdown(cooldownLeft || joinState.remainingMs)}
              </Text>
              <View style={{ width: "100%", marginTop: 20 }}>
                <RetroButton
                  title="RE-QUEUE"
                  variant="primary"
                  labelColorClass="text-black"
                  disabled={(cooldownLeft || joinState.remainingMs) > 0}
                  onPress={() => void retry()}
                />
                <RetroButton
                  title="HOME"
                  variant="neutral"
                  size="md"
                  faceHeight={56}
                  labelColorClass={hub.isDark ? "text-white" : "text-black"}
                  onPress={leaveLobby}
                />
              </View>
            </View>
          </HardShadow>
        </SafeAreaView>
      </HubBackdrop>
    );
  }

  return (
    <HubBackdrop>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }} edges={["top", "bottom"]}>
        <MatchmakingTopBar onBack={leaveLobby} />

        {joinState.status === "display_name" ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <HardShadow offset={6} radius={24}>
              <View
                style={{
                  backgroundColor: hub.surface,
                  borderWidth: 3,
                  borderColor: hub.border,
                  borderRadius: 24,
                  padding: 24,
                  alignItems: "center",
                }}
              >
                <Text className={`${hub.inkClass} font-black uppercase text-center`} style={{ fontSize: 22 }}>
                  Display name not allowed
                </Text>
                <Text className={`${hub.inkClass} font-semibold text-center`} style={{ fontSize: 14, marginTop: 10 }}>
                  {joinState.message}
                </Text>
                <View style={{ width: "100%", marginTop: 20 }}>
                  <RetroButton
                    title="UPDATE DISPLAY NAME"
                    variant="primary"
                    labelColorClass="text-black"
                    onPress={updateDisplayName}
                  />
                  <RetroButton
                    title="HOME"
                    variant="neutral"
                    size="md"
                    faceHeight={56}
                    labelColorClass={hub.isDark ? "text-white" : "text-black"}
                    onPress={leaveLobby}
                  />
                </View>
              </View>
            </HardShadow>
          </View>
        ) : joinState.status === "auth" ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <HardShadow offset={6} radius={24}>
              <View
                style={{
                  backgroundColor: hub.surface,
                  borderWidth: 3,
                  borderColor: hub.border,
                  borderRadius: 24,
                  padding: 24,
                  alignItems: "center",
                }}
              >
                <Text className={`${hub.inkClass} font-black uppercase text-center`} style={{ fontSize: 22 }}>
                  {SIGN_IN_AGAIN_MESSAGE}
                </Text>
                <Text className={`${hub.inkClass} font-semibold text-center`} style={{ fontSize: 14, marginTop: 10 }}>
                  Your online session expired or is missing. Sign in to keep matchmaking.
                </Text>
                <View style={{ width: "100%", marginTop: 20 }}>
                  <RetroButton
                    title="SIGN IN"
                    variant="primary"
                    labelColorClass="text-black"
                    onPress={() => exitReplace(router, SINGLE_SIGN_IN_ROUTE)}
                  />
                </View>
              </View>
            </HardShadow>
          </View>
        ) : (
          <>
            <View style={{ alignItems: "center", marginTop: 4 }}>
              <HardShadow offset={4} radius={16}>
                <View
                  style={{
                    backgroundColor: status.bannerTone === "emerald" ? HUB_EMERALD : HUB_YELLOW,
                    borderWidth: 4,
                    borderColor: hub.border,
                    borderRadius: 16,
                    paddingHorizontal: 28,
                    paddingVertical: 10,
                    transform: [{ rotate: "-1.5deg" }],
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  {status.bannerTone === "emerald" ? (
                    <Text className="text-black font-black" style={{ fontSize: 22 }}>
                      ✓
                    </Text>
                  ) : null}
                  <Text className="text-black font-black uppercase" style={{ fontSize: 26, letterSpacing: 0.8 }}>
                    {status.banner}
                  </Text>
                </View>
              </HardShadow>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
                <View
                  style={{
                    backgroundColor: HUB_CYAN,
                    borderWidth: 2,
                    borderColor: hub.border,
                    borderRadius: 8,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                  }}
                >
                  <Text className="text-black font-black uppercase" style={{ fontSize: 11, letterSpacing: 0.6 }}>
                    PUBLIC
                  </Text>
                </View>
                <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 12, letterSpacing: 0.8 }}>
                  PLAY WITH ANYONE ONLINE
                </Text>
              </View>
            </View>

            <MatchmakingStatusCard status={status} />

            {joinState.status === "error" ? (
              <View
                style={{
                  marginTop: 12,
                  backgroundColor: "#fda4af",
                  borderWidth: 3,
                  borderColor: hub.border,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <Text className="text-black font-black uppercase text-center" style={{ fontSize: 12 }}>
                  {joinState.message}
                </Text>
                <View style={{ marginTop: 10 }}>
                  <RetroButton title="TRY AGAIN" variant="secondary" size="md" labelColorClass="text-black" onPress={() => void retry()} />
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 18, marginHorizontal: 4 }}>
              <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 12, letterSpacing: 0.8 }}>
                PLAYERS · {playerCount} / {ONLINE_MAX_PLAYERS}
              </Text>
              <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 12, letterSpacing: 0.8 }}>
                {readyCount} / {playerCount} READY
              </Text>
            </View>

            <ScrollView style={{ flex: 1, marginTop: 10 }} showsVerticalScrollIndicator={false}>
              {showRoster
                ? roster.map((player) => {
                    const remaining = readyDeadlineRemainingMs(player.readyDeadlineAt ?? 0, nowMs);
                    const showDeadline = shouldShowReadyDeadline({
                      isReady: !!player.isReady,
                      isConnected: player.isConnected,
                      readyDeadlineAt: player.readyDeadlineAt ?? 0,
                    });
                    return (
                      <MatchmakingPlayerCard
                        key={player.id}
                        name={visibleName(player)}
                        isMe={player.id === myPlayer?.id}
                        isReady={!!player.isReady}
                        deadlineLabel={showDeadline ? formatReadyDeadline(remaining) : null}
                        deadlineUrgent={showDeadline && isReadyDeadlineUrgent(remaining)}
                        actions={
                          <PlayerModerationActions
                            userId={player.userId}
                            displayName={player.name}
                            isSelf={player.id === myPlayer?.id}
                            compact
                          />
                        }
                      />
                    );
                  })
                : null}
              {playerCount < ONLINE_MAX_PLAYERS ? (
                <View
                  style={{
                    minHeight: 56,
                    borderWidth: 3,
                    borderStyle: "dashed",
                    borderColor: hub.dashedBorder,
                    borderRadius: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 14,
                  }}
                >
                  <Text className="font-black uppercase" style={{ fontSize: 12, letterSpacing: 0.8, color: hub.mutedInk }}>
                    + OPEN SPOTS · UP TO 12 PLAYERS
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={{ paddingBottom: 8, paddingTop: 8 }}>
              {showLocalDeadline ? (
                <View
                  style={{
                    marginBottom: 10,
                    backgroundColor: localUrgent ? "#fb7185" : HUB_YELLOW,
                    borderWidth: 3,
                    borderColor: hub.border,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                  }}
                >
                  <Text className="text-black font-black uppercase text-center" style={{ fontSize: 14, letterSpacing: 0.4 }}>
                    READY UP IN {formatReadyDeadline(localDeadlineMs)}
                  </Text>
                </View>
              ) : null}
              <RetroButton
                title={isReady ? "CANCEL READY" : "READY UP!"}
                variant={isReady ? "secondary" : "primary"}
                labelColorClass="text-black"
                disabled={joinState.status !== "joined"}
                onPress={() => colyseusService.sendReady(!isReady)}
                style={longWait ? undefined : { marginBottom: 0 }}
              />
              {longWait ? (
                <RetroButton
                  title="TRY PRACTICE MODE"
                  variant="secondary"
                  size="md"
                  faceHeight={56}
                  labelColorClass="text-black"
                  onPress={tryPractice}
                  style={{ marginBottom: 0 }}
                />
              ) : null}
            </View>
          </>
        )}
      </SafeAreaView>
    </HubBackdrop>
  );
}
