import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import {
  LayoutChangeEvent,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import {
  playButtonClickSound,
  startTriviaMusic,
  stopTriviaMusic,
} from "../../utils/sound";
import {
  resolveTriviaQuestionCard,
  TRIVIA_ANSWER_AREA_MIN_HEIGHT,
  TRIVIA_CARD_BORDER,
  TRIVIA_CARD_PADDING,
  TRIVIA_COLUMN_PADDING_TOP,
  TRIVIA_QUESTION_MARGIN,
  TRIVIA_SCREEN_PADDING_X,
  TRIVIA_TEXT_PADDING_X,
  TRIVIA_TITLE_MARGIN,
  triviaQuestionMaxCardHeight,
  triviaQuestionTextWidth,
} from "../../utils/triviaQuestionLayout";
import { useGameData } from "./useGameData";

function TriviaQuestionCard({
  question,
  windowWidth,
  maxCardHeight,
  isDark,
}: {
  question: string;
  windowWidth: number;
  maxCardHeight: number;
  isDark: boolean;
}) {
  const [measuredTextHeight, setMeasuredTextHeight] = useState(0);
  const questionCard = resolveTriviaQuestionCard({
    question,
    textWidth: triviaQuestionTextWidth(windowWidth),
    maxCardHeight,
    measuredTextHeight,
  });

  const onQuestionTextLayout = (event: LayoutChangeEvent) => {
    const next = Math.ceil(event.nativeEvent.layout.height);
    setMeasuredTextHeight((prev) => (prev === next ? prev : next));
  };

  const questionText = (
    <Text
      className="text-black font-black text-center"
      style={{
        width: "100%",
        paddingHorizontal: TRIVIA_TEXT_PADDING_X,
        fontSize: questionCard.fontSize,
        lineHeight: questionCard.lineHeight,
      }}
      onLayout={onQuestionTextLayout}
    >
      {question}
    </Text>
  );

  return (
    <View
      style={{
        width: "100%",
        position: "relative",
        marginBottom: TRIVIA_QUESTION_MARGIN,
        minHeight: questionCard.cardHeight,
        height: questionCard.questionScrolls ? questionCard.cardHeight : undefined,
        maxHeight: Number.isFinite(maxCardHeight) ? maxCardHeight : undefined,
      }}
    >
      <View
        style={[StyleSheet.absoluteFillObject, { borderRadius: 28 }]}
        className={isDark ? "bg-white" : "bg-black"}
      />
      <View
        style={{
          width: "100%",
          minHeight: questionCard.questionScrolls ? undefined : questionCard.cardHeight,
          height: questionCard.questionScrolls ? "100%" : undefined,
          borderRadius: 28,
          borderWidth: TRIVIA_CARD_BORDER,
          borderColor: isDark ? "#ffffff" : "#000000",
          padding: TRIVIA_CARD_PADDING,
          justifyContent: "center",
          alignItems: "stretch",
          overflow: questionCard.questionScrolls ? "hidden" : "visible",
          transform: [{ translateY: -6 }, { translateX: -6 }],
        }}
        className={isDark ? "bg-yellow-500" : "bg-yellow-300"}
      >
        {questionCard.questionScrolls ? (
          <ScrollView
            style={{ flex: 1, width: "100%" }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              width: "100%",
            }}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {questionText}
          </ScrollView>
        ) : (
          questionText
        )}
      </View>
    </View>
  );
}

export function TriviaUI() {
  const { timer, myPlayer, sendAction } = useGameData();
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";
  const [pressedIdx, setPressedIdx] = useState<number | null>(null);
  const [localTransitioning, setLocalTransitioning] = useState(false);
  const [columnHeight, setColumnHeight] = useState(0);
  const [titleHeight, setTitleHeight] = useState(0);
  const { width: windowWidth } = useWindowDimensions();

  let gameData: any = {};
  try {
    gameData = JSON.parse(myPlayer?.gameData || "{}");
  } catch (e) {}

  useEffect(() => {
    return () => {
      stopTriviaMusic();
    };
  }, []);

  useEffect(() => {
    if (!gameData.gameOver && (timer === undefined || timer > 0)) {
      startTriviaMusic();
    } else {
      stopTriviaMusic();
    }
  }, [gameData.gameOver, timer]);

  useEffect(() => {
    if (gameData.isTransitioning && !gameData.gameOver) {
      setLocalTransitioning(true);
      const timerId = setTimeout(() => {
        setLocalTransitioning(false);
      }, 3500);
      return () => clearTimeout(timerId);
    } else {
      setLocalTransitioning(false);
    }
  }, [gameData.isTransitioning, gameData.gameOver, gameData.index]);

  const handleAnswer = (opt: string, idx: number) => {
    if (
      (timer !== undefined && timer <= 0) ||
      gameData.gameOver ||
      localTransitioning ||
      gameData.isTransitioning ||
      gameData.isLockedOut
    )
      return;
    playButtonClickSound();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    sendAction({ action: "answer", answer: opt });
  };

  const colors = [
    { bg: "bg-rose-400" },
    { bg: "bg-indigo-400" },
    { bg: "bg-cyan-400" },
    { bg: "bg-emerald-400" },
  ];

  const question = gameData.question || "Fetching next question...";
  const maxCardHeight =
    columnHeight > 0
      ? triviaQuestionMaxCardHeight(columnHeight, titleHeight)
      : Number.POSITIVE_INFINITY;

  const onColumnLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    setColumnHeight((prev) => (prev === next ? prev : next));
  };
  const onTitleLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    setTitleHeight((prev) => (prev === next ? prev : next));
  };

  return (
    <View
      className="flex-1 items-center w-full"
      style={{
        paddingTop: TRIVIA_COLUMN_PADDING_TOP,
        paddingHorizontal: TRIVIA_SCREEN_PADDING_X,
      }}
      onLayout={onColumnLayout}
    >
      <Text
        onLayout={onTitleLayout}
        className={`text-2xl font-black text-center uppercase tracking-widest ${isDark ? "text-white" : "text-black"}`}
        style={{
          marginBottom: TRIVIA_TITLE_MARGIN,
          textShadowColor: isDark ? "#ec4899" : "#facc15",
          textShadowOffset: { width: 2, height: 2 },
          textShadowRadius: 0,
        }}
      >
        {gameData.gameOver ||
        (gameData.total && (gameData.index ?? 0) >= gameData.total)
          ? "Done!"
          : timer !== undefined && timer <= 0
            ? "Time's Up!"
            : `TRIVIA RACE! (${(gameData.index ?? 0) + 1}/${gameData.total || 5})`}
      </Text>

      <TriviaQuestionCard
        key={`${question}\u0000${Math.round(windowWidth)}`}
        question={question}
        windowWidth={windowWidth}
        maxCardHeight={maxCardHeight}
        isDark={isDark}
      />

      {/* Answer Options list */}
      <ScrollView
        className="w-full flex-1"
        style={{ minHeight: TRIVIA_ANSWER_AREA_MIN_HEIGHT }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 10 }}
      >
        <View className="w-full  gap-2 p-1">
          {gameData.options?.map((opt: string, idx: number) => {
            const isLocked = gameData.isLockedOut;
            const isTransitioning =
              localTransitioning || gameData.isTransitioning;
            const isGameOver = gameData.gameOver;
            const isTimeUp = timer !== undefined && timer <= 0;
            const isDisabled =
              isLocked || isTransitioning || isGameOver || isTimeUp;
            const isCorrect = isGameOver && opt === gameData.correctAnswer;
            const color = colors[idx % colors.length];
            const isThisPressed = pressedIdx === idx;
            const translateOffset = !isDisabled && !isThisPressed ? -4 : 0;

            const btnClass = isDisabled
              ? isCorrect
                ? "bg-emerald-400"
                : isDark
                  ? "bg-zinc-700 opacity-50"
                  : "bg-zinc-300 opacity-50"
              : color.bg;

            return (
              <View key={idx} style={styles.optionWrapper}>
                {/* Shadow */}
                <View
                  style={[StyleSheet.absoluteFillObject, { borderRadius: 20 }]}
                  className={isDark ? "bg-white" : "bg-black"}
                />

                {/* Touchable Button Body */}
                <TouchableOpacity
                  activeOpacity={1}
                  delayPressIn={0}
                  onPressIn={() => {
                    if (!isDisabled) setPressedIdx(idx);
                  }}
                  onPressOut={() => setPressedIdx(null)}
                  onPress={() => handleAnswer(opt, idx)}
                  disabled={isDisabled}
                  style={{
                    width: "100%",
                    minHeight: 72,
                    borderRadius: 20,
                    borderWidth: 4,
                    borderColor: isDark ? "#ffffff" : "#000000",
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    transform: [
                      { translateY: translateOffset },
                      { translateX: translateOffset },
                    ],
                  }}
                  className={btnClass}
                >
                  <Text
                    className="text-black text-xl font-black text-center tracking-tight"
                    numberOfLines={2}
                  >
                    {opt}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {gameData.isLockedOut &&
          !localTransitioning &&
          !gameData.isTransitioning &&
          !gameData.gameOver && (
            <Text className="text-red-500 font-black text-lg mt-6 tracking-widest text-center uppercase">
              Waiting for someone to get it right...
            </Text>
          )}
      </ScrollView>

      {/* Transition Modal overlay */}
      <Modal
        visible={localTransitioning && !gameData.gameOver}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setLocalTransitioning(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setLocalTransitioning(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.75)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 24,
          }}
        >
          {(() => {
            const hasWinner =
              !!gameData.roundWinner &&
              gameData.roundWinner !== "Nobody" &&
              gameData.roundWinner !== "";
            return (
              <TouchableOpacity
                activeOpacity={1}
                onPress={(e) => e.stopPropagation()}
                className="w-full max-w-sm relative"
              >
                {/* Modal Shadow */}
                <View
                  style={[StyleSheet.absoluteFillObject, { borderRadius: 28 }]}
                  className={isDark ? "bg-white" : "bg-black"}
                />

                {/* Modal Body */}
                <View
                  style={{
                    borderRadius: 28,
                    borderWidth: 4,
                    borderColor: isDark ? "#ffffff" : "#000000",
                    transform: [{ translateY: -6 }, { translateX: -6 }],
                    paddingHorizontal: 24,
                    paddingVertical: 32,
                    alignItems: "center",
                  }}
                  className={hasWinner ? "bg-emerald-400" : "bg-red-400"}
                >
                  <Text className="text-black font-black text-xl tracking-[0.2em] mb-2 text-center uppercase">
                    CORRECT ANSWER
                  </Text>
                  <Text
                    className="text-black text-4xl font-black text-center mb-6 tracking-tight px-2"
                    adjustsFontSizeToFit
                    numberOfLines={2}
                  >
                    {gameData.correctAnswer}
                  </Text>

                  <View className="bg-black/20 w-3/4 h-[3px] rounded-full mb-6" />

                  <Text
                    className="text-white font-black text-2xl text-center tracking-wider bg-black px-5 py-2 rounded-2xl border-2 border-black"
                    adjustsFontSizeToFit
                    numberOfLines={1}
                  >
                    {hasWinner ? gameData.roundWinner : "NOBODY"}
                  </Text>
                  <Text className="text-black/85 font-black text-xs uppercase mt-2 tracking-[0.3em] text-center">
                    {hasWinner ? "ANSWERED CORRECTLY!" : "ANSWERED CORRECTLY"}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })()}
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  optionWrapper: {
    width: "100%",
    position: "relative",
    marginBottom: 4,
  },
  scoreBannerWrapper: {
    width: "80%",
    height: 52,
    position: "relative",
  },
});
