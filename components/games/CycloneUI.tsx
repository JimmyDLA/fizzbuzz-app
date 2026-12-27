import {
  playButtonClickSound,
  playWhooshSound,
  stopWhooshSound,
} from "@/utils/sound";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import {
  CYCLONE_STOP_BUTTON_SIZE,
  cycloneRingLayout,
  type CycloneRingLayout,
} from "../../utils/responsiveGameLayout";
import { useGameData } from "./useGameData";

const NUM_LIGHTS = 50;
const SPEED_MS = 1500; // ms per full rotation
const TARGET_INDEX = 0; // Top dead center
const ARC = (Math.PI * 2) / NUM_LIGHTS;

interface BulbProps {
  index: number;
  activeIndex: SharedValue<number>;
  stoppedIndex: number | null;
  isDark: boolean;
  layout: CycloneRingLayout;
}

// Bulb component for performance isolation
const Bulb = ({
  index,
  activeIndex,
  stoppedIndex,
  isDark,
  layout,
}: BulbProps) => {
  const angle = index * ARC - Math.PI / 2; // Start at top
  const cx = layout.centerX + layout.radius * Math.cos(angle);
  const cy = layout.centerY + layout.radius * Math.sin(angle);

  const isTarget = index === TARGET_INDEX;

  const style = useAnimatedStyle(() => {
    let color = isTarget ? "#3B82F6" : "#334155"; // Default inactive (yellow target, gray others)
    let scale = 1;

    // Use stopped index if the player hit stop, otherwise use the live spinning index
    const currentActive =
      stoppedIndex !== null
        ? stoppedIndex
        : Math.floor(activeIndex.value) % NUM_LIGHTS;

    if (currentActive === index) {
      color = isTarget ? "#59ff00ff" : "#FCD34D"; // Green if stopped on target, Blue otherwise
      scale = 1.2;
    }

    return {
      backgroundColor: color,
      transform: [{ scale }],
      shadowColor: color,
      shadowOpacity: currentActive === index ? 0.9 : 0,
      shadowRadius: 12,
    };
  });

  return (
    <Animated.View
      style={[
        styles.bulb,
        {
          left: cx - 8,
          top: cy - 8,
          borderWidth: 2,
          borderColor: isDark ? "#ffffff" : "#000000",
        },
        style,
      ]}
    />
  );
};

export function CycloneUI() {
  const { myPlayer, sendAction } = useGameData();
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const layout = cycloneRingLayout(containerSize.width, containerSize.height);

  let isTurbo = false;
  try {
    const fx = JSON.parse(myPlayer?.activeEffects || "{}");
    isTurbo = !!fx.turbo;
  } catch (e) {}

  const currentSpeed = isTurbo ? SPEED_MS * 2 : SPEED_MS; // 0.5x speed for Turbo

  const activeIndex = useSharedValue(0);
  const [localStop, setLocalStop] = useState<number | null>(null);
  const [isPressed, setIsPressed] = useState(false);

  let gameData: any = {};
  try {
    gameData = JSON.parse(myPlayer?.gameData || "{}");
  } catch (e) {}

  useEffect(() => {
    // Start spinning
    activeIndex.value = 0;
    activeIndex.value = withRepeat(
      withTiming(NUM_LIGHTS, { duration: currentSpeed, easing: Easing.linear }),
      -1,
      false,
    );
    playWhooshSound();

    return () => {
      cancelAnimation(activeIndex);
      stopWhooshSound();
    };
  }, [currentSpeed]);

  // When game finishes (server timeout or all stopped), hardcode to stoppedIndex if it wasn't captured locally
  useEffect(() => {
    if (gameData.finished) {
      stopWhooshSound();
      if (localStop === null && gameData.stoppedIndex !== null) {
        setLocalStop(gameData.stoppedIndex);
      }
    }
  }, [gameData.finished, gameData.stoppedIndex, localStop]);

  const handleStop = () => {
    if (localStop !== null || gameData.finished) return; // Already stopped
    playButtonClickSound();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    stopWhooshSound();

    // Capture precise visually rendered index
    const currentIndex = Math.floor(activeIndex.value) % NUM_LIGHTS;
    cancelAnimation(activeIndex);
    activeIndex.value = currentIndex; // Freeze
    setLocalStop(currentIndex);

    sendAction({ action: "stop", index: currentIndex });
  };

  const onContainerLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainerSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height },
    );
  };

  const bulbs = [];
  for (let i = 0; i < NUM_LIGHTS; i++) {
    bulbs.push(
      <Bulb
        key={i}
        index={i}
        activeIndex={activeIndex}
        stoppedIndex={localStop}
        isDark={isDark}
        layout={layout}
      />,
    );
  }

  const isDisabled = localStop !== null || gameData.finished;
  const translateOffset = !isDisabled && !isPressed ? -5 : 0;
  const stopHalf = CYCLONE_STOP_BUTTON_SIZE / 2;

  return (
    <View
      style={styles.container}
      className={isDark ? "bg-zinc-950" : "bg-green-500"}
      onLayout={onContainerLayout}
    >
      <View
        style={[
          styles.gameArea,
          {
            width: layout.gameAreaWidth,
            height: layout.gameAreaHeight,
          },
        ]}
      >
        {/* Downward pointing arrow to target bullseye bulb */}
        <Text
          style={{
            position: "absolute",
            left: layout.centerX - 25,
            top: layout.centerY - layout.radius - 45,
            width: 50,
            textAlign: "center",
            fontSize: 36,
            color: isDark ? "#ffffff" : "#000000",
            fontWeight: "900",
          }}
        >
          ▼
        </Text>

        {bulbs}

        {/* STOP Button with physical shadow backing */}
        <View
          style={[
            styles.stopButtonWrapper,
            {
              top: layout.centerY - stopHalf,
              left: layout.centerX - stopHalf,
              width: CYCLONE_STOP_BUTTON_SIZE,
              height: CYCLONE_STOP_BUTTON_SIZE,
            },
          ]}
        >
          {/* Shadow */}
          <View
            style={[StyleSheet.absoluteFillObject, { borderRadius: 50 }]}
            className={isDark ? "bg-white" : "bg-black"}
          />
          {/* Button Face */}
          <TouchableOpacity
            activeOpacity={1}
            delayPressIn={0}
            onPressIn={() => {
              if (!isDisabled) setIsPressed(true);
            }}
            onPressOut={() => setIsPressed(false)}
            onPress={handleStop}
            disabled={isDisabled}
            style={[
              StyleSheet.absoluteFillObject,
              {
                borderRadius: 50,
                borderWidth: 4,
                borderColor: isDark ? "#ffffff" : "#000000",
                justifyContent: "center",
                alignItems: "center",
                transform: [
                  { translateY: translateOffset },
                  { translateX: translateOffset },
                ],
              },
            ]}
            className={
              isDisabled
                ? isDark
                  ? "bg-zinc-700 opacity-50"
                  : "bg-zinc-300 opacity-50"
                : "bg-red-500"
            }
          >
            <Text className="text-black font-black text-xl tracking-widest uppercase">
              STOP
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  gameArea: {
    position: "relative",
  },
  bulb: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  stopButtonWrapper: {
    position: "absolute",
  },
  resultBannerWrapper: {
    position: "absolute",
    bottom: 50,
    width: "85%",
  },
});
