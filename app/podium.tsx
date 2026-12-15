import { router } from "expo-router";
import LottieView from "lottie-react-native";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { FadeIn } from "../components/FadeIn";
import { RetroButton } from "../components/RetroButton";
import { RoundBadge } from "../components/RoundBadge";
import { StandingsBars } from "../components/StandingsBars";
import { memphisShapes } from "../constants/theme";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { colyseusService } from "../store/colyseusService";
import { RootState } from "../store/store";

export default function PodiumScreen() {
  const { podium, standings, sessionId, roundCount, totalRounds, theme, gamePhase } = useSelector(
    (state: RootState) => state.lobby,
  );
  const isDark = theme === "dark";
  const reduceMotion = useReduceMotion();

  const goHome = () => {
    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.replace("/");
    colyseusService.leaveAfterGameOver();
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
        />

        <View className="pb-4 pt-2">
          <RetroButton title="HOME" variant="primary" onPress={goHome} />
        </View>
      </View>
    </SafeAreaView>
  );
}
