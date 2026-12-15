import LottieView from "lottie-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { formatBetNet } from "../utils/betting";
import { NORMAL_WIN_POINTS, coinDropSchedule } from "../utils/chartCoins";
import { playCoinDropSound } from "../utils/sound";

const coinsAnimation = require("../assets/images/coins_animation.json");

/** One coin from the chart drop, so a gain other than +3 can play that many. */
const oneCoinAnimation = {
  ...coinsAnimation,
  layers: (coinsAnimation.layers as { nm?: string }[]).filter(
    (layer) => typeof layer.nm === "string" && layer.nm.startsWith("Coin_1"),
  ),
};

const coinLottieStyle = {
  position: "absolute" as const,
  width: 80,
  height: 80,
  left: -21,
  top: -23,
  pointerEvents: "none" as const,
};

/**
 * The HOST pill is positioned on the player row, not the name column.
 * The name column grows when a match hides the ready dot, so an offset
 * from that column slides the pill off the row.
 * `translateY: "-50%"` keeps half the pill above the row's top edge.
 */
export const HOST_BADGE_STYLE = {
  position: "absolute" as const,
  top: 0,
  right: 8,
  zIndex: 2,
  transform: [{ translateY: "-50%" as const }],
};

function DelayedCoinDrop({
  delayMs,
  playKey,
}: {
  delayMs: number;
  playKey: number;
}) {
  const [started, setStarted] = useState(delayMs === 0);

  useEffect(() => {
    if (delayMs === 0) {
      setStarted(true);
      return;
    }
    setStarted(false);
    const timer = setTimeout(() => setStarted(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs, playKey]);

  if (!started) return null;
  return (
    <LottieView
      key={`${playKey}-${delayMs}`}
      source={oneCoinAnimation}
      autoPlay
      loop={false}
      style={coinLottieStyle}
    />
  );
}

interface RetroPlayerCardProps {
  name: string;
  isMe: boolean;
  isHost: boolean;
  rank?: number;
  score?: number;
  isReady?: boolean;
  isConnected?: boolean;
  triggerAnimationKey?: number;
  isWinner?: boolean;
  /**
   * Points this drop counts up. Omit on a win to keep the +3 drop.
   * 0 plays nothing.
   */
  pointGain?: number;
  /** Net change from this betting round. Omit to hide the chip. */
  betNet?: number | null;
}

export function RetroPlayerCard({
  name,
  isMe,
  isHost,
  rank,
  score,
  isReady,
  isConnected,
  triggerAnimationKey,
  isWinner,
  pointGain,
  betNet,
}: RetroPlayerCardProps) {
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";
  const isAway = isConnected === false;

  const isWinnerOfLastGame = !!isWinner && score !== undefined;
  const countedGain = isWinnerOfLastGame
    ? pointGain == null
      ? NORMAL_WIN_POINTS
      : Math.max(0, Math.floor(pointGain))
    : 0;
  const previousScore =
    countedGain > 0
      ? Math.max(0, (score ?? 0) - countedGain)
      : (score ?? 0);

  const [hasCompletedAnimation, setHasCompletedAnimation] = useState(false);
  const [displayScore, setDisplayScore] = useState(previousScore);
  const [testKey, setTestKey] = useState(0);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const lastProcessedKeyRef = useRef<number>(0);

  const triggerPop = () => {
    scaleAnim.setValue(1);
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.35,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    if (
      triggerAnimationKey === undefined ||
      triggerAnimationKey === 0 ||
      countedGain <= 0
    ) {
      setHasCompletedAnimation(false);
      lastProcessedKeyRef.current = 0;
      if (countedGain > 0) {
        setDisplayScore(previousScore);
      } else {
        setDisplayScore(score ?? 0);
      }
      return;
    }

    if (lastProcessedKeyRef.current !== triggerAnimationKey) {
      lastProcessedKeyRef.current = triggerAnimationKey;
      const finalScore = score ?? 0;
      setDisplayScore(Math.max(0, finalScore - countedGain));
      setHasCompletedAnimation(false);

      // Landings match the coin animation. Three coins are 200, 450, and 700 ms.
      const timers = coinDropSchedule(countedGain).map((step) =>
        setTimeout(() => {
          setDisplayScore(Math.max(0, finalScore - step.pointsLeft));
          triggerPop();
          if (step.playSound) playCoinDropSound();
          if (step.pointsLeft === 0) setHasCompletedAnimation(true);
        }, step.delayMs),
      );

      return () => {
        for (const timer of timers) clearTimeout(timer);
      };
    } else if (!hasCompletedAnimation) {
      setDisplayScore(previousScore);
    } else {
      setDisplayScore(score ?? 0);
    }
  }, [triggerAnimationKey, score, countedGain, previousScore]);

  const cardColorClass = isMe
    ? isDark
      ? "bg-cyan-500"
      : "bg-cyan-300"
    : isDark
      ? "bg-zinc-800"
      : "bg-white";

  const avatarBgClass = isMe
    ? isDark
      ? "bg-yellow-500"
      : "bg-yellow-400"
    : isDark
      ? "bg-pink-500"
      : "bg-pink-300";

  const nameColorClass = isMe
    ? "text-black"
    : isDark
      ? "text-white"
      : "text-black";

  const rankTextColorClass = isDark ? "text-white" : "text-black";
  let netChipClass = "bg-zinc-200";
  if (betNet != null && betNet > 0) netChipClass = "bg-emerald-400";
  else if (betNet != null && betNet < 0) netChipClass = "bg-rose-400";

  return (
    <View
      testID={`player-row-${name}`}
      className="w-full relative mb-4"
      style={
        isAway
          ? { opacity: 0.45, overflow: "visible" }
          : { overflow: "visible" }
      }
    >
      {/* Behind Shadow */}
      <View
        style={[
          StyleSheet.absoluteFillObject,
          { borderRadius: 20, top: 4, left: 4 },
        ]}
        className={isDark ? "bg-white" : "bg-black"}
      />

      {/* Card Body */}
      <View
        style={{
          borderRadius: 20,
          borderWidth: 3,
          borderColor: isDark ? "#ffffff" : "#000000",
          padding: 14,
        }}
        className={`flex-row items-center justify-between ${cardColorClass}`}
      >
        <View testID={`player-name-${name}`} className="flex-row items-center flex-1">
          {/* Rank Prefix */}
          {rank !== undefined && (
            <Text
              className={`${rankTextColorClass} font-black text-3xl mr-3`}
              style={{
                textShadowColor: isDark ? "#06b6d4" : "#facc15",
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 0,
              }}
            >
              #{rank}
            </Text>
          )}

          {/* Initials Avatar */}
          <View
            className={`w-12 h-12 rounded-full border-2 border-black items-center justify-center mr-3 ${avatarBgClass}`}
          >
            <Text className="text-2xl font-black text-black">
              {name.charAt(0).toUpperCase()}
            </Text>
          </View>

          {/* Player Name */}
          <Text
            className={`text-2xl font-black ${nameColorClass} flex-1`}
            numberOfLines={1}
          >
            {name}
          </Text>
        </View>

        {betNet != null && (
          <View
            style={{
              borderWidth: 2,
              borderColor: isDark ? "#ffffff" : "#000000",
              borderRadius: 12,
            }}
            className={`items-center px-2 py-1 ml-2 ${netChipClass}`}
          >
            <Text className="text-black font-black text-[8px] uppercase leading-none">
              Net
            </Text>
            <Text className="text-black font-black text-sm leading-none mt-0.5">
              {formatBetNet(betNet)}
            </Text>
          </View>
        )}

        {/* Score Indicator */}
        {score !== undefined && (
          <Animated.View
            style={{
              borderWidth: 2,
              borderColor: isDark ? "#ffffff" : "#000000",
              borderRadius: 12,
              position: "relative",
              transform: [{ scale: scaleAnim }],
            }}
            className="flex-row items-center bg-blue-400 px-3 py-1.5 ml-2 shadow-[2px_2px_0px_0px_#000]"
          >
            <View className="w-5 h-7 bg-yellow-200 rounded-[8px] border-2 border-black items-center justify-center mr-2">
              <View className="w-1 h-3.5 bg-black rounded-full" />
            </View>
            <Text className="text-black font-black text-xl">
              {displayScore}
            </Text>

            {((triggerAnimationKey !== undefined && triggerAnimationKey > 0) ||
              testKey > 0) &&
              countedGain === NORMAL_WIN_POINTS && (
                <LottieView
                  key={`${triggerAnimationKey || 0}-${testKey}`}
                  source={require("../assets/images/coins_animation.json")}
                  autoPlay
                  loop={false}
                  style={coinLottieStyle}
                />
              )}
            {triggerAnimationKey !== undefined &&
              triggerAnimationKey > 0 &&
              countedGain > 0 &&
              countedGain !== NORMAL_WIN_POINTS &&
              coinDropSchedule(countedGain).map((step, index) => (
                <DelayedCoinDrop
                  key={`${triggerAnimationKey}-${index}`}
                  delayMs={Math.max(0, step.delayMs - 200)}
                  playKey={triggerAnimationKey}
                />
              ))}
          </Animated.View>
        )}

        {/* Ready Status Indicator. A grace-period seat is away, never ready. */}
        {(isReady !== undefined || isAway) && (
          <View
            style={{
              borderWidth: 2,
              borderColor: isDark ? "#ffffff" : "#000000",
              borderRadius: 20,
            }}
            className={`px-2 py-2 ml-2 ${
              isAway
                ? "bg-zinc-400"
                : isReady
                  ? "bg-emerald-400"
                  : "bg-yellow-300"
            }`}
          >
            {/* <Text className="text-black font-black text-xs uppercase">
              {isAway ? "AWAY" : isReady ? "READY" : "WAITINGs"}
            </Text> */}
          </View>
        )}
      </View>

      {isHost && (
        <View
          testID={`host-badge-${name}`}
          pointerEvents="none"
          style={HOST_BADGE_STYLE}
          className="bg-green-400 px-2 py-0.5 border-2 border-black rounded-lg"
        >
          <Text className="text-[10px] font-black text-black">HOST</Text>
        </View>
      )}
    </View>
  );
}
