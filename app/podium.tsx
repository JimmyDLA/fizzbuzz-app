import LottieView from "lottie-react-native";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { FadeIn } from "../components/FadeIn";
import { RetroButton } from "../components/RetroButton";
import { RoundBadge } from "../components/RoundBadge";
import { StandingsBars } from "../components/StandingsBars";
import { WaitingForHostPill } from "../components/WaitingForHostPill";
import { memphisShapes } from "../constants/theme";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { colyseusService } from "../store/colyseusService";
import { RootState } from "../store/store";
import { findLocalPlayer } from "../utils/localPlayer";
import { matchExitRoute } from "../utils/matchmaking";
import { exitTo, forwardReplace } from "../utils/screenTransitions";
import {
  LEAVE_LABEL,
  NON_HOST_LEAVE_MS,
  lobbyReturnControl,
  nonHostLeaveVisible,
} from "../utils/returnToLobby";
import { useRouter } from "expo-router";

export default function PodiumScreen() {
  const router = useRouter();
  const {
    podium,
    standings,
    sessionId,
    roundCount,
    totalRounds,
    playerName,
    players,
    theme,
    gamePhase,
    matchKind,
  } = useSelector((state: RootState) => state.lobby);
  const isDark = theme === "dark";
  const reduceMotion = useReduceMotion();
  const onlineMatch = matchKind === "online";
  const me = findLocalPlayer(players, sessionId, playerName);
  const isHost = !onlineMatch && !!me?.isHost;
  const [returning, setReturning] = useState(() => colyseusService.returnToLobbyPending);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const control = lobbyReturnControl({ isHost, returning });
  const canLeave = nonHostLeaveVisible({
    isHost,
    gameOverAtMs: colyseusService.gameOverShownAt,
    nowMs,
  });

  useEffect(() => {
    colyseusService.noteGameOverShown();
  }, []);

  useEffect(() => {
    if (!isHost) setReturning(false);
  }, [isHost]);

  useEffect(() => {
    if (isHost || canLeave) return;
    const shownAt = colyseusService.gameOverShownAt;
    const elapsed = shownAt == null ? 0 : Date.now() - shownAt;
    const wait = Math.max(0, NON_HOST_LEAVE_MS - elapsed);
    const timer = setTimeout(() => setNowMs(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [isHost, canLeave]);

  const goBackToLobby = () => {
    if (control.kind !== "button" || control.disabled) return;
    const outcome = colyseusService.requestReturnToLobby();
    if (outcome === "pending") setReturning(true);
  };

  const leaveAlone = () => {
    if (!canLeave) return;
    colyseusService.leaveGameOverAlone();
  };

  const leaveOnlineMatch = () => {
    colyseusService.disconnect();
    exitTo(router, matchExitRoute("online"));
  };

  const playAgainOnline = () => {
    colyseusService.playAgainOnline();
    forwardReplace(router, "/single/matchmaking");
  };

  const renderBackgroundDebris = () => {
    return memphisShapes.map((shape, i) => {
      const transform = shape.rotate ? [{ rotate: shape.rotate }] : [];
      if (shape.type === "dots") {
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              top: shape.top as any,
              left: shape.left as any,
              opacity: 0.15,
            }}
          >
            <Text
              className={`font-black tracking-widest text-lg ${isDark ? "text-zinc-700" : "text-black"}`}
            >
              •••••{"\n"}•••••{"\n"}•••••
            </Text>
          </View>
        );
      }
      return (
        <View
          key={i}
          style={{
            position: "absolute",
            top: shape.top as any,
            left: shape.left as any,
            width: shape.size,
            height: shape.size,
            borderRadius: shape.type === "circle" ? 999 : 4,
            borderWidth: 2,
            borderColor: isDark ? "#ffffff" : "#000000",
            transform: transform as any,
            opacity: 0.4,
          }}
          className={shape.color}
        />
      );
    });
  };

  return (
    <SafeAreaView
      style={StyleSheet.absoluteFillObject}
      className={`${isDark ? "bg-zinc-950" : "bg-amber-50"}`}
    >
      {renderBackgroundDebris()}
      {reduceMotion === false ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
          <LottieView
            source={require("../assets/images/confetti.json")}
            autoPlay
            loop={false}
            style={{ width: "100%", height: "70%" }}
          />
        </View>
      ) : null}

      <View className="flex-1 px-5 pt-4">
        <FadeIn>
          <View className="items-center mb-4">
            <Text
              accessibilityRole="header"
              className={`text-4xl font-black uppercase tracking-widest text-center ${isDark ? "text-white" : "text-black"}`}
              style={{
                textShadowColor: isDark ? "#facc15" : "#f472b6",
                textShadowOffset: { width: 3, height: 3 },
                textShadowRadius: 0,
              }}
            >
              Game over
            </Text>
            <RoundBadge
              phase={gamePhase}
              roundCount={roundCount}
              totalRounds={totalRounds}
              isDark={isDark}
              className="mt-3"
            />
          </View>
        </FadeIn>

        <StandingsBars
          standings={standings}
          podium={podium}
          sessionId={sessionId}
          isDark={isDark}
          reduceMotion={reduceMotion}
          players={players}
        />

        <View className="pt-2" style={{ paddingBottom: 24 }}>
          {onlineMatch ? (
            <>
              <RetroButton
                title="PLAY AGAIN"
                variant="primary"
                size="md"
                labelColorClass="text-black"
                onPress={playAgainOnline}
                style={{ marginBottom: 8 }}
              />
              <RetroButton
                title="HOME"
                variant="neutral"
                size="md"
                labelColorClass="text-black"
                onPress={leaveOnlineMatch}
                style={{ marginBottom: 0 }}
              />
            </>
          ) : control.kind === "button" ? (
            <View style={{ opacity: control.disabled ? 0.6 : 1 }}>
              <RetroButton
                title={control.label}
                variant="primary"
                size="md"
                disabled={control.disabled}
                onPress={goBackToLobby}
                style={{ marginBottom: 0 }}
              />
            </View>
          ) : (
            <WaitingForHostPill isDark={isDark} />
          )}
          {onlineMatch ? (
            <Text
              className={`text-center font-black text-[11px] tracking-wider uppercase mt-2 ${isDark ? "text-white/60" : "text-black/60"}`}
            >
              Play again finds a new online match
            </Text>
          ) : (
            <Text
              className={`text-center font-black text-[11px] tracking-wider uppercase mt-2 ${isDark ? "text-white/60" : "text-black/60"}`}
            >
              {control.hint}
            </Text>
          )}
          {!onlineMatch && canLeave ? (
            <View className="mt-3">
              <RetroButton
                title={LEAVE_LABEL}
                variant="danger"
                size="md"
                onPress={leaveAlone}
                style={{ marginBottom: 0 }}
              />
            </View>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}
