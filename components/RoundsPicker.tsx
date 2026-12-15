import * as Haptics from "expo-haptics";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  Text,
  View,
  type AccessibilityActionEvent,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSelector } from "react-redux";
import { useClickSound } from "../hooks/useClickSound";
import { colyseusService } from "../store/colyseusService";
import { RootState } from "../store/store";
import { hostControlsAvailable } from "../utils/returnToLobby";
import {
  ROUND_CHOICES,
  coerceRoundChoice,
  stepRoundChoice,
} from "../utils/rounds";

const FACE = 56;
const SHADOW = 4;
const SLOT = FACE + SHADOW;
const TILE_W = 104;
const TILE_H = 56;
const TILE_RADIUS = 18;
const BUTTON_RADIUS = 16;
const BORDER = 3;
const BAR_LENGTH = 28;
const BAR_THICKNESS = 6;
const SLIDE_MS = 180;

const MIN_ROUNDS = ROUND_CHOICES[0];
const MAX_ROUNDS = ROUND_CHOICES[ROUND_CHOICES.length - 1];

const HOST_ACTIONS = [{ name: "increment" }, { name: "decrement" }];

export function RoundsPicker({ isHost }: { isHost: boolean }) {
  const { totalRounds, theme, matchLengthSupported, gamePhase } = useSelector(
    (state: RootState) => state.lobby,
  );
  const isDark = theme === "dark";
  const shown = coerceRoundChoice(totalRounds);
  const canEdit = hostControlsAvailable({
    isHost,
    phase: gamePhase,
    matchLengthSupported,
  });
  const atMin = shown === MIN_ROUNDS;
  const atMax = shown === MAX_ROUNDS;

  if (!matchLengthSupported) return null;

  const changeRounds = (direction: 1 | -1) => {
    if (!canEdit) return;
    const next = stepRoundChoice(shown, direction);
    if (next === shown) return;
    colyseusService.sendSetRounds(next);
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === "increment") changeRounds(1);
    if (event.nativeEvent.actionName === "decrement") changeRounds(-1);
  };

  return (
    <View className="w-full mb-4 items-center">
      <Text
        accessible={false}
        importantForAccessibility="no"
        style={{ marginBottom: 12 }}
        className={`text-center text-2xl font-black uppercase tracking-widest ${isDark ? "text-white" : "text-black"}`}
      >
        HOW MANY ROUNDS
      </Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="How many rounds"
        accessibilityValue={{ text: `${shown} rounds` }}
        accessibilityActions={canEdit ? HOST_ACTIONS : undefined}
        onAccessibilityAction={canEdit ? onAccessibilityAction : undefined}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
        }}
      >
        {canEdit ? (
          <StepButton
            glyph="minus"
            disabled={atMin}
            isDark={isDark}
            onPress={() => changeRounds(-1)}
            accessibilityLabel="Decrease rounds"
            accessibilityHint={`Currently ${shown}, minimum ${MIN_ROUNDS}`}
          />
        ) : (
          <SlotSpacer />
        )}
        <RoundsValue
          isDark={isDark}
          rounds={shown}
          accessibilityLabel={canEdit ? undefined : `${shown} rounds, host's pick`}
        />
        {canEdit ? (
          <StepButton
            glyph="plus"
            disabled={atMax}
            isDark={isDark}
            onPress={() => changeRounds(1)}
            accessibilityLabel="Increase rounds"
            accessibilityHint={`Currently ${shown}, maximum ${MAX_ROUNDS}`}
          />
        ) : (
          <SlotSpacer />
        )}
      </View>
      {!canEdit ? (
        <Text
          style={{ marginTop: 6 }}
          className={`text-xs font-black tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-black/60"}`}
        >
          {"HOST'S PICK"}
        </Text>
      ) : null}
    </View>
  );
}

function SlotSpacer() {
  return (
    <View
      style={{ width: SLOT, height: SLOT }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

function StepButton({
  glyph,
  disabled,
  isDark,
  onPress,
  accessibilityLabel,
  accessibilityHint,
}: {
  glyph: "minus" | "plus";
  disabled: boolean;
  isDark: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint: string;
}) {
  const [pressed, setPressed] = useState(false);
  const playClickSound = useClickSound();
  const borderColor = isDark ? "#ffffff" : "#000000";
  const sunk = pressed && !disabled;

  const handlePressIn = () => {
    if (disabled) return;
    setPressed(true);
    playClickSound();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={() => setPressed(false)}
      onPress={disabled ? undefined : onPress}
      style={{ width: SLOT, height: SLOT }}
    >
      {!disabled ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: FACE,
            height: FACE,
            top: SHADOW,
            left: SHADOW,
            borderRadius: BUTTON_RADIUS,
          }}
          className={isDark ? "bg-white" : "bg-black"}
        />
      ) : null}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: FACE,
          height: FACE,
          top: SHADOW,
          left: SHADOW,
          borderRadius: BUTTON_RADIUS,
          borderWidth: BORDER,
          borderColor,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.4 : 1,
          transform: [
            { translateX: sunk ? 0 : -SHADOW },
            { translateY: sunk ? 0 : -SHADOW },
          ],
        }}
        className={glyph === "minus" ? "bg-pink-400" : "bg-emerald-400"}
      >
        {glyph === "minus" ? <MinusIcon /> : <PlusIcon />}
      </View>
    </Pressable>
  );
}

function MinusIcon() {
  return (
    <View
      style={{
        width: BAR_LENGTH,
        height: BAR_THICKNESS,
        borderRadius: BAR_THICKNESS / 2,
        backgroundColor: "#000000",
      }}
    />
  );
}

function PlusIcon() {
  const cross = (BAR_LENGTH - BAR_THICKNESS) / 2;
  return (
    <View style={{ width: BAR_LENGTH, height: BAR_LENGTH }}>
      <View
        style={{
          position: "absolute",
          width: BAR_LENGTH,
          height: BAR_THICKNESS,
          top: cross,
          left: 0,
          borderRadius: BAR_THICKNESS / 2,
          backgroundColor: "#000000",
        }}
      />
      <View
        style={{
          position: "absolute",
          width: BAR_THICKNESS,
          height: BAR_LENGTH,
          top: 0,
          left: cross,
          borderRadius: BAR_THICKNESS / 2,
          backgroundColor: "#000000",
        }}
      />
    </View>
  );
}

function RoundsValue({
  isDark,
  rounds,
  accessibilityLabel,
}: {
  isDark: boolean;
  rounds: number;
  accessibilityLabel?: string;
}) {
  const reduceMotion = useRef(false);
  const reduceMotionKnown = useRef(false);
  const previous = useRef(rounds);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const borderColor = isDark ? "#ffffff" : "#000000";

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!active) return;
      reduceMotion.current = enabled;
      reduceMotionKnown.current = true;
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        reduceMotion.current = enabled;
        reduceMotionKnown.current = true;
      },
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useLayoutEffect(() => {
    const from = previous.current;
    if (from === rounds) return;

    const play = (skip: boolean) => {
      previous.current = rounds;
      if (skip) {
        translateY.value = 0;
        scale.value = 1;
        return;
      }
      translateY.value = rounds > from ? TILE_H : -TILE_H;
      scale.value = 0.9;
      translateY.value = withTiming(0, { duration: SLIDE_MS });
      scale.value = withTiming(1, { duration: SLIDE_MS });
    };

    if (reduceMotionKnown.current) {
      play(reduceMotion.current);
      return;
    }

    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (cancelled) return;
        reduceMotion.current = enabled;
        reduceMotionKnown.current = true;
        play(enabled);
      },
      () => {
        if (!cancelled) play(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [rounds, scale, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <View
      accessible={accessibilityLabel != null}
      accessibilityLabel={accessibilityLabel}
      style={{ width: TILE_W + SHADOW, height: TILE_H + SHADOW }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: TILE_W,
          height: TILE_H,
          top: SHADOW,
          left: SHADOW,
          borderRadius: TILE_RADIUS,
        }}
        className={isDark ? "bg-white" : "bg-black"}
      />
      <View
        pointerEvents="none"
        style={{
          width: TILE_W,
          height: TILE_H,
          borderRadius: TILE_RADIUS,
          borderWidth: BORDER,
          borderColor,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        className={isDark ? "bg-zinc-800" : "bg-white"}
      >
        <Animated.View style={animatedStyle}>
          <Text
            accessible={false}
            importantForAccessibility="no"
            className={`font-black text-4xl ${isDark ? "text-white" : "text-black"}`}
          >
            {rounds}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}
