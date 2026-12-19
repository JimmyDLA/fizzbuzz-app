import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { useSelector } from "react-redux";
import { useClickSound } from "../hooks/useClickSound";
import { RootState } from "../store/store";

interface RetroButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "neutral" | "success" | "danger";
  size?: "sm" | "md" | "lg";
  colorClass?: string;
  shadowColorClass?: string;
  disabled?: boolean;
  accessibilityState?: { disabled?: boolean };
  accessibilityLabel?: string;
  style?: ViewStyle;
  /** Black (or another) label. Existing buttons keep today's white labels when this is omitted. */
  labelColorClass?: string;
  subtitle?: string;
  /** Face height. The hard shadow adds `offset` below and to the right. */
  faceHeight?: number;
  titleFontSize?: number;
  numberOfLines?: number;
  letterSpacing?: number;
  /** Dimmed while another action is in progress. */
  dimmed?: boolean;
  loading?: boolean;
}

export function RetroButton({
  title,
  onPress,
  variant = "primary",
  size = "lg",
  colorClass,
  shadowColorClass = "bg-black",
  disabled = false,
  accessibilityState,
  accessibilityLabel,
  style,
  labelColorClass,
  subtitle,
  faceHeight,
  titleFontSize,
  numberOfLines = 1,
  letterSpacing,
  dimmed = false,
  loading = false,
}: RetroButtonProps) {
  const [isPressed, setIsPressed] = useState(false);
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";
  const playClickSound = useClickSound();

  // Default color mappings matching the Memphis/Neo-Brutalist palette
  const baseColors = {
    primary: "bg-emerald-400", // Vibrant retro cyan
    secondary: "bg-yellow-400", // Taxi yellow
    neutral: isDark ? "bg-zinc-800" : "bg-white", // Neutral gray/white
    success: "bg-cyan-600", // Playful retro green
    danger: "bg-pink-400", // Hot pink
  };

  const selectedColorClass = colorClass || baseColors[variant];
  const activeShadowColorClass =
    shadowColorClass === "bg-black"
      ? isDark
        ? "bg-white"
        : "bg-black"
      : shadowColorClass;

  const handlePressIn = () => {
    if (disabled || loading) return;
    setIsPressed(true);
    playClickSound();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handlePressOut = () => {
    setIsPressed(false);
  };

  // Determine text color based on theme and variant
  const textColorClass = labelColorClass
    ? labelColorClass
    : isDark
      ? variant === "neutral"
        ? "text-white"
        : "text-black"
      : variant === "neutral"
        ? "text-black"
        : "text-white";

  const textShadowStyle =
    labelColorClass || variant === "neutral" || isDark ? {} : styles.textShadow;

  const sizeConfig = {
    sm: {
      height: 40,
      borderRadius: 12,
      borderWidth: 2.5,
      offset: 3,
      fontSize: 13,
      textClass: "text-xs font-black tracking-wider",
      marginBottom: 0,
      paddingHorizontal: 8,
    },
    md: {
      height: 52,
      borderRadius: 16,
      borderWidth: 3,
      offset: 3.5,
      fontSize: 17,
      textClass: "text-base font-black tracking-widest",
      marginBottom: 8,
      paddingHorizontal: 12,
    },
    lg: {
      height: 72,
      borderRadius: 20,
      borderWidth: 4,
      offset: 4,
      fontSize: 22,
      textClass: "text-2xl font-black tracking-widest",
      marginBottom: 16,
      paddingHorizontal: 16,
    },
  }[size];

  const face = faceHeight ?? sizeConfig.height;
  const fontSize = titleFontSize ?? sizeConfig.fontSize;
  const spinnerColor = textColorClass === "text-white" ? "#ffffff" : "#000000";
  const inactive = disabled || loading;

  const label = loading ? (
    <ActivityIndicator color={spinnerColor} />
  ) : (
    <>
      <Text
        className={`${textColorClass} ${subtitle ? "font-black text-center" : sizeConfig.textClass} text-center`}
        style={[
          { fontSize, fontWeight: "900", letterSpacing },
          textShadowStyle,
        ]}
        numberOfLines={numberOfLines}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          className={`${textColorClass} font-black uppercase text-center`}
          style={{ fontSize: 12, marginTop: 7, letterSpacing: 0.7, fontWeight: "900" }}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      ) : null}
    </>
  );

  // Subtitle and custom face heights need to grow with Dynamic Type.
  // The original absolute layout stays for every existing button.
  if (subtitle || faceHeight) {
    return (
      <TouchableOpacity
        activeOpacity={1}
        delayPressIn={0}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={accessibilityState ?? { disabled: inactive, busy: loading }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={inactive ? undefined : onPress}
        style={[{ width: "100%", marginBottom: sizeConfig.marginBottom, opacity: dimmed ? 0.5 : 1 }, style]}
      >
        <View style={{ minHeight: face }}>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: sizeConfig.offset,
              left: sizeConfig.offset,
              right: -sizeConfig.offset,
              bottom: -sizeConfig.offset,
              borderRadius: sizeConfig.borderRadius,
            }}
            className={activeShadowColorClass}
          />
          <View
            style={{
              minHeight: face,
              borderRadius: sizeConfig.borderRadius,
              borderWidth: sizeConfig.borderWidth,
              borderColor: isDark ? "#ffffff" : "#000000",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: sizeConfig.paddingHorizontal,
              paddingVertical: 8,
              transform: [
                { translateY: !isPressed ? -sizeConfig.offset : 0 },
                { translateX: !isPressed ? -sizeConfig.offset : 0 },
              ],
            }}
            className={selectedColorClass}
          >
            {label}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={1}
      delayPressIn={0}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState ?? { disabled: inactive, busy: loading }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={inactive ? undefined : onPress}
      style={[{ width: "100%", marginBottom: sizeConfig.marginBottom, opacity: dimmed ? 0.5 : 1 }, style]}
    >
      <View style={{ height: face, position: "relative", width: "100%" }}>
        {/* Shadow block offset */}
        <View
          style={[StyleSheet.absoluteFillObject, { borderRadius: sizeConfig.borderRadius }]}
          className={activeShadowColorClass}
        />
        {/* Foreground button content */}
        <View
          style={[
            StyleSheet.absoluteFillObject,
            {
              borderRadius: sizeConfig.borderRadius,
              borderWidth: sizeConfig.borderWidth,
              borderColor: isDark ? "#ffffff" : "#000000",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: sizeConfig.paddingHorizontal,
              transform: [
                { translateY: !isPressed ? -sizeConfig.offset : 0 },
                { translateX: !isPressed ? -sizeConfig.offset : 0 },
              ],
            },
          ]}
          className={selectedColorClass}
        >
          {label}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  textShadow: {
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 1,
  },
});
