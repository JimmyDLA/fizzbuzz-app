import { ReactNode, useLayoutEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import {
  barStaggerMs,
  placeLabel,
  pointsPlacement,
  rowAccessibilityLabel,
  type BarRowMetrics,
  type StandingEntry,
} from "../utils/rounds";

const BAR_RADIUS = 10;
const BAR_BORDER = 3;
const BAR_SHADOW = 4;
const POINTS_GAP = 10;
const GROW_MS = 420;
const POINTS_FADE_MS = 120;
const LABEL_POP_MS = 160;
const LABEL_STAGGER_MS = 40;
const HEADER_LEAD_MS = 150;
const EASE_OUT = Easing.out(Easing.cubic);

const PLACE_FILL: Record<number, string> = {
  1: "#facc15",
  2: "#e4e4e7",
  3: "#fb923c",
};

function barFill(place: number, isDark: boolean): string {
  return PLACE_FILL[place] ?? (isDark ? "#27272a" : "#ffffff");
}

function pointsInk(place: number, isDark: boolean, inside: boolean): string {
  if (!inside) return isDark ? "#ffffff" : "#000000";
  if (place >= 4 && isDark) return "#ffffff";
  return "#000000";
}

export function ScoreBarRow({
  row,
  index,
  rowCount,
  length,
  play,
  metrics,
  isYou,
  isDark,
  reduceMotion,
  displayName,
  actions,
}: {
  row: StandingEntry;
  index: number;
  rowCount: number;
  length: number;
  play: boolean;
  metrics: BarRowMetrics;
  isYou: boolean;
  isDark: boolean;
  reduceMotion: boolean;
  displayName?: string;
  actions?: ReactNode;
}) {
  const width = useSharedValue(0);
  const rowOpacity = useSharedValue(0);
  const pointsOpacity = useSharedValue(0);
  const labelOpacity = useSharedValue(0);
  const labelScale = useSharedValue(0.85);

  useLayoutEffect(() => {
    if (!play) return;
    if (reduceMotion) {
      width.value = length;
      labelScale.value = 1;
      pointsOpacity.value = 1;
      labelOpacity.value = 1;
      rowOpacity.value = 0;
      rowOpacity.value = withTiming(1, { duration: HEADER_LEAD_MS });
      return;
    }

    rowOpacity.value = 1;
    const stagger = barStaggerMs(rowCount);
    const barDelay = HEADER_LEAD_MS + (rowCount - 1 - index) * stagger;
    width.value = 0;
    width.value = withDelay(barDelay, withTiming(length, { duration: GROW_MS, easing: EASE_OUT }));
    pointsOpacity.value = 0;
    pointsOpacity.value = withDelay(barDelay + GROW_MS, withTiming(1, { duration: POINTS_FADE_MS }));
    const firstFinish = HEADER_LEAD_MS + (rowCount - 1) * stagger + GROW_MS;
    const labelDelay = firstFinish + index * LABEL_STAGGER_MS;
    labelOpacity.value = 0;
    labelScale.value = 0.85;
    labelOpacity.value = withDelay(labelDelay, withTiming(1, { duration: LABEL_POP_MS }));
    labelScale.value = withDelay(
      labelDelay,
      withTiming(1, { duration: LABEL_POP_MS, easing: EASE_OUT }),
    );
  }, [
    play,
    reduceMotion,
    length,
    index,
    rowCount,
    width,
    rowOpacity,
    pointsOpacity,
    labelOpacity,
    labelScale,
  ]);

  const rowStyle = useAnimatedStyle(() => ({ opacity: rowOpacity.value }));
  const barStyle = useAnimatedStyle(() => ({ width: width.value }));
  const pointsStyle = useAnimatedStyle(() => ({ opacity: pointsOpacity.value }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: labelOpacity.value,
    transform: [{ scale: labelScale.value }],
  }));

  const ink = isDark ? "#ffffff" : "#000000";
  const placement = pointsPlacement(length);
  const inside = placement === "inside";
  const fill = barFill(row.place, isDark);
  const pointsSize = metrics.barHeight >= 36 ? 13 : 11;
  const pointsColor = pointsInk(row.place, isDark, inside);
  const label = placeLabel(row.place, row.tied);
  const shownName = displayName ?? row.name;

  return (
    <Animated.View
      accessible
      accessibilityRole="text"
      accessibilityLabel={rowAccessibilityLabel({ ...row, name: shownName }, isYou)}
      style={rowStyle}
    >
      <Animated.View
        style={[
          {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: metrics.labelGap,
            minWidth: 0,
            transformOrigin: "left center",
          },
          labelStyle,
        ]}
      >
        <Text
          accessible={false}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={{
            flexShrink: 0,
            marginRight: 8,
            fontSize: metrics.labelSize,
            fontWeight: "900",
            letterSpacing: 0.8,
            textTransform: "uppercase",
            color: ink,
          }}
        >
          {label}
        </Text>
        <Text
          accessible={false}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={{
            flexShrink: 1,
            minWidth: 0,
            fontSize: metrics.nameSize,
            fontWeight: "900",
            textTransform: "uppercase",
            color: isYou ? "#ec4899" : ink,
          }}
        >
          {shownName}
        </Text>
        {isYou ? (
          <View
            accessible={false}
            style={{
              flexShrink: 0,
              marginLeft: 6,
              backgroundColor: "#000000",
              borderRadius: 5,
              paddingHorizontal: 5,
              paddingVertical: 1,
            }}
          >
            <Text
              accessible={false}
              maxFontSizeMultiplier={1.3}
              style={{
                color: "#ffffff",
                fontSize: 9,
                fontWeight: "900",
                letterSpacing: 1,
              }}
            >
              YOU
            </Text>
          </View>
        ) : null}
        {actions ? <View style={{ marginLeft: 8, flexShrink: 0 }}>{actions}</View> : null}
      </Animated.View>

      <View style={{ height: metrics.barHeight }}>
        <Animated.View
          style={[
            {
              position: "absolute",
              top: BAR_SHADOW,
              left: BAR_SHADOW,
              height: metrics.barHeight,
              borderRadius: BAR_RADIUS,
              backgroundColor: ink,
            },
            barStyle,
          ]}
        />
        <Animated.View
          style={[
            {
              height: metrics.barHeight,
              borderRadius: BAR_RADIUS,
              borderWidth: BAR_BORDER,
              borderColor: ink,
              backgroundColor: fill,
              overflow: "hidden",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "flex-end",
              paddingRight: inside ? POINTS_GAP : 0,
            },
            barStyle,
          ]}
        >
          {inside ? (
            <Animated.View style={pointsStyle}>
              <Text
                accessible={false}
                maxFontSizeMultiplier={1.3}
                numberOfLines={1}
                style={{
                  fontSize: pointsSize,
                  fontWeight: "900",
                  letterSpacing: 0.5,
                  color: pointsColor,
                  includeFontPadding: false,
                }}
              >
                {row.points} PTS
              </Text>
            </Animated.View>
          ) : null}
        </Animated.View>
        {inside ? null : (
          <Animated.View
            style={[
              pointsStyle,
              {
                position: "absolute",
                left: length + POINTS_GAP,
                top: 0,
                height: metrics.barHeight,
                justifyContent: "center",
              },
            ]}
          >
            <Text
              accessible={false}
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              style={{
                fontSize: pointsSize,
                fontWeight: "900",
                letterSpacing: 0.5,
                color: pointsColor,
                includeFontPadding: false,
              }}
            >
              {row.points} PTS
            </Text>
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}
