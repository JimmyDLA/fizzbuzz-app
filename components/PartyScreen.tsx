import { ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import { memphisShapesForChrome } from "../utils/memphisShapes";
import { SettingsDropdown } from "./SettingsDropdown";
import { RetroIconButton } from "./RetroIconButton";
import { cardFillClass, chromeTokens, type GameMode } from "../utils/modeSelect";
import { RootState } from "../store/store";

type HeroSize = "home" | "signin" | "compact";

type PartyScreenProps = {
  pill: string;
  wordmark?: string;
  hero?: HeroSize;
  showBack?: boolean;
  onBack?: () => void;
  backLabel?: string;
  scroll?: boolean;
  children: ReactNode;
};

const HERO = {
  home: { tile: 144, border: 4, shadow: 6, fb: 60, word: 60, wordShadow: 4, marginTop: 64, marginBottom: 40 },
  signin: { tile: 112, border: 4, shadow: 5, fb: 46, word: 48, wordShadow: 3, marginTop: 40, marginBottom: 26 },
  compact: { tile: 64, border: 3, shadow: 4, fb: 22, word: 30, wordShadow: 3, marginTop: 8, marginBottom: 16 },
} as const;

export function PartyScreen({
  pill,
  wordmark = "FizzBuzz",
  hero = "home",
  showBack = false,
  onBack,
  backLabel = "Back",
  scroll = false,
  children,
}: PartyScreenProps) {
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const gameMode = (useSelector((state: RootState) => state.lobby.gameMode) ?? null) as GameMode;
  const isDark = theme === "dark";
  const chrome = chromeTokens(isDark ? "dark" : "light");
  const shapes = memphisShapesForChrome(showBack);
  const metrics = HERO[hero];
  const tileShadow = {
    home: isDark
      ? "shadow-[6px_6px_0px_0px_rgba(255,255,255,1)]"
      : "shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]",
    signin: isDark
      ? "shadow-[5px_5px_0px_0px_rgba(255,255,255,1)]"
      : "shadow-[5px_5px_0px_0px_rgba(0,0,0,1)]",
    compact: isDark
      ? "shadow-[4px_4px_0px_0px_rgba(255,255,255,1)]"
      : "shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]",
  }[hero];

  const body = (
    <>
      <View style={{ alignItems: "center", marginTop: metrics.marginTop, marginBottom: metrics.marginBottom }}>
        <View
          style={{
            width: metrics.tile,
            height: metrics.tile,
            borderWidth: metrics.border,
            borderColor: chrome.borderColor,
            borderRadius: 16,
            marginBottom: hero === "compact" ? 12 : 24,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ rotate: "-4deg" }],
          }}
          className={`bg-yellow-400 ${tileShadow}`}
        >
          <Text style={{ fontSize: metrics.fb, fontWeight: "900" }} className="text-black">
            FB
          </Text>
        </View>
        <Text
          className={`${chrome.wordmarkClass} text-center uppercase`}
          style={{
            fontSize: metrics.word,
            fontWeight: "900",
            marginBottom: 8,
            textShadowColor: chrome.wordmarkShadow,
            textShadowOffset: { width: metrics.wordShadow, height: metrics.wordShadow },
            textShadowRadius: 0,
          }}
        >
          {wordmark}
        </Text>
        <View
          className={`py-1 px-4 rounded-xl border-2 ${isDark ? "border-white bg-zinc-800" : "border-black bg-black"} mt-1`}
        >
          <Text
            className={`font-black tracking-widest text-xs uppercase text-center ${isDark ? "text-white" : "text-yellow-400"}`}
          >
            {pill}
          </Text>
        </View>
      </View>

      <View className="w-full relative">
        <View
          style={[StyleSheet.absoluteFillObject, { borderRadius: 24, top: 8, left: 8 }]}
          className={chrome.shadowClass}
        />
        <View
          style={{
            borderRadius: 24,
            borderWidth: 4,
            borderColor: chrome.borderColor,
            padding: 20,
          }}
          className={cardFillClass(gameMode)}
        >
          {children}
        </View>
      </View>
    </>
  );

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View
        style={StyleSheet.absoluteFillObject}
        className={`${chrome.backgroundClass} px-6`}
      >
        {shapes.map((shape, index) => {
          const transform = shape.rotate ? [{ rotate: shape.rotate }] : [];
          if (shape.type === "dots") {
            return (
              <View
                key={index}
                style={{ position: "absolute", top: shape.top as never, left: shape.left as never, opacity: 0.15 }}
              >
                <Text className={`font-black tracking-widest text-lg ${isDark ? "text-zinc-700" : "text-black"}`}>
                  •••••{"\n"}•••••{"\n"}•••••
                </Text>
              </View>
            );
          }
          return (
            <View
              key={index}
              style={{
                position: "absolute",
                top: shape.top as never,
                left: shape.left as never,
                width: shape.size,
                height: shape.size,
                borderRadius: shape.type === "circle" ? 999 : 4,
                borderWidth: 2,
                borderColor: chrome.borderColor,
                transform: transform as never,
                opacity: 0.4,
              }}
              className={shape.color}
            />
          );
        })}

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 w-full max-w-sm mx-auto"
        >
          <SettingsDropdown
            isHomeScreen
            style={{ position: "absolute", top: 50, right: 0, zIndex: 10 }}
          />
          {showBack && onBack ? (
            <View style={{ position: "absolute", top: 50, left: 0, zIndex: 10 }}>
              <RetroIconButton
                icon="chevron-back"
                accessibilityLabel={backLabel}
                onPress={onBack}
              />
            </View>
          ) : null}

          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingBottom: 24 }}
              showsVerticalScrollIndicator={false}
            >
              {body}
            </ScrollView>
          ) : (
            <View className="flex-1 justify-center">{body}</View>
          )}
        </KeyboardAvoidingView>
      </View>
    </TouchableWithoutFeedback>
  );
}
