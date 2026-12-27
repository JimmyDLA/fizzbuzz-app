import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewInstance,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import {
  perfectionControlsLocked,
  perfectionFinishedLabel,
  perfectionPlayerFinished,
} from "../../utils/perfection";
import { perfectionBoardSize } from "../../utils/responsiveGameLayout";
import { playNegativeSound, playPapSound } from "../../utils/sound";
import { useGameData } from "./useGameData";

interface ShapeProps {
  shapeIdx: number;
  size: number;
  color: string;
}

const practiceShapes = Array.from(Array(16).keys()).sort(
  () => Math.random() - 0.5,
);

export function PerfectionShape({ shapeIdx, size, color }: ShapeProps) {
  const containerStyle = {
    width: size,
    height: size,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  switch (shapeIdx) {
    case 0: // Circle
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.9,
              height: size * 0.9,
              borderRadius: (size * 0.9) / 2,
              backgroundColor: color,
            }}
          />
        </View>
      );
    case 1: // Square
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.85,
              height: size * 0.85,
              backgroundColor: color,
              borderRadius: 4,
            }}
          />
        </View>
      );
    case 2: // Triangle
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: size * 0.45,
              borderRightWidth: size * 0.45,
              borderBottomWidth: size * 0.85,
              borderLeftColor: "transparent",
              borderRightColor: "transparent",
              borderBottomColor: color,
            }}
          />
        </View>
      );
    case 3: // Rectangle
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.95,
              height: size * 0.55,
              backgroundColor: color,
              borderRadius: 3,
            }}
          />
        </View>
      );
    case 4: // 5-point Star
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons name="star" size={size} color={color} />
        </View>
      );
    case 5: // Diamond
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.65,
              height: size * 0.65,
              backgroundColor: color,
              transform: [{ rotate: "45deg" }],
              borderRadius: 2,
            }}
          />
        </View>
      );
    case 6: // Hexagon
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons name="hexagon" size={size} color={color} />
        </View>
      );
    case 7: // Pentagon
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons name="pentagon" size={size} color={color} />
        </View>
      );
    case 8: // Cross
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.85,
              height: size * 0.85,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                position: "absolute",
                width: size * 0.85,
                height: size * 0.25,
                backgroundColor: color,
                borderRadius: 3,
              }}
            />
            <View
              style={{
                position: "absolute",
                width: size * 0.25,
                height: size * 0.85,
                backgroundColor: color,
                borderRadius: 3,
              }}
            />
          </View>
        </View>
      );
    case 9: // Oval
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.95,
              height: size * 0.6,
              borderRadius: (size * 0.6) / 2,
              backgroundColor: color,
            }}
          />
        </View>
      );
    case 10: // Trapezoid
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.45,
              height: 0,
              borderLeftWidth: size * 0.25,
              borderRightWidth: size * 0.25,
              borderBottomWidth: size * 0.8,
              borderLeftColor: "transparent",
              borderRightColor: "transparent",
              borderBottomColor: color,
            }}
          />
        </View>
      );
    case 11: // Heart
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons
            name="heart"
            size={size * 0.95}
            color={color}
          />
        </View>
      );
    case 12: // Shield
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons
            name="shield"
            size={size * 0.95}
            color={color}
          />
        </View>
      );
    case 13: // 6-point Star
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons name="hexagram" size={size} color={color} />
        </View>
      );
    case 14: // Arrow
      return (
        <View style={containerStyle}>
          <MaterialCommunityIcons
            name="arrow-up-bold"
            size={size}
            color={color}
          />
        </View>
      );
    case 15: // Parallelogram
      return (
        <View style={containerStyle}>
          <View
            style={{
              width: size * 0.7,
              height: size * 0.55,
              backgroundColor: color,
              transform: [{ skewX: "-20deg" }],
              borderRadius: 2,
            }}
          />
        </View>
      );
    default:
      return null;
  }
}

export function PerfectionUI() {
  const { myPlayer, selectedPlayers, sendAction } = useGameData();
  const currentGameType = useSelector((state: RootState) => state.lobby.currentGameType);

  let gameData: any = {};
  try {
    gameData = JSON.parse(myPlayer?.gameData || "{}");
  } catch (e) {}

  const shapes = gameData.shapes || practiceShapes;

  const [matchedShapes, setMatchedShapes] = useState<number[]>([]);
  const [boardLayout, setBoardLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [draggingShape, setDraggingShape] = useState<number | null>(null);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });

  const boardRef = useRef<ViewInstance>(null);
  const containerRef = useRef<ViewInstance>(null);
  const [containerPagePos, setContainerPagePos] = useState({ x: 0, y: 0 });
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const dragPosRef = useRef({ x: 0, y: 0 });
  const boardSize = perfectionBoardSize(
    containerSize.width,
    containerSize.height,
  );

  // Reset matched shapes on a new game/round when the shape layout changes
  const shapesJoined = shapes.join(",");
  useEffect(() => {
    setMatchedShapes([]);
  }, [shapesJoined]);

  const measureLayouts = useCallback(() => {
    boardRef.current?.measure((x, y, width, height, pageX, pageY) => {
      if (width > 0) {
        setBoardLayout({ x: pageX, y: pageY, width, height });
      }
    });
    containerRef.current?.measure((x, y, width, height, pageX, pageY) => {
      if (width > 0) {
        setContainerPagePos({ x: pageX, y: pageY });
      }
    });
  }, []);

  const onContainerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      setContainerSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
      // Short delay to let native positions settle
      setTimeout(measureLayouts, 200);
    },
    [measureLayouts],
  );

  useEffect(() => {
    const timeoutId = setTimeout(measureLayouts, 200);
    return () => clearTimeout(timeoutId);
  }, [boardSize, measureLayouts]);

  const remainingShapes = Array.from({ length: 16 }, (_, i) => i).filter(
    (idx) => !matchedShapes.includes(idx),
  );
  const playerDone = perfectionPlayerFinished({
    playerId: myPlayer?.id,
    matchedCount: matchedShapes.length,
    finishedPlayerIds: gameData.finishedPlayerIds,
  });
  const boardLocked = perfectionControlsLocked({
    mode: currentGameType,
    playerId: myPlayer?.id,
    matchedCount: matchedShapes.length,
    gameFinished: gameData.finished,
    matchFinished: gameData.matchFinished,
    finishedPlayerIds: gameData.finishedPlayerIds,
    timeoutWinners: gameData.timeoutWinners,
  });
  const finishedIds = Array.isArray(gameData.finishedPlayerIds)
    ? gameData.finishedPlayerIds.filter((id: unknown) => typeof id === "string")
    : [];
  const bothTeammatesFinished =
    currentGameType === "2v2" &&
    Array.isArray(selectedPlayers) &&
    selectedPlayers.length === 4 &&
    selectedPlayers.every((id: string) => finishedIds.includes(id));
  const matchOver =
    gameData.matchFinished === true ||
    bothTeammatesFinished ||
    (gameData.finished === true &&
      (currentGameType !== "2v2" ||
        (Array.isArray(gameData.timeoutWinners) && gameData.timeoutWinners.length > 0)));
  const finishedLabel = perfectionFinishedLabel({
    mode: currentGameType,
    playerDone,
    matchOver,
  });

  const checkHit = useCallback(
    (absX: number, absY: number, shapeIndex: number) => {
      if (boardLocked || !boardLayout || shapes.length === 0) return;

      const slotIdx = shapes.indexOf(shapeIndex);
      if (slotIdx === -1) return;

      const row = Math.floor(slotIdx / 4);
      const col = slotIdx % 4;
      const slotSize = boardLayout.width / 4;

      const slotX = boardLayout.x + col * slotSize;
      const slotY = boardLayout.y + row * slotSize;

      // Bounding check with small tolerance padding
      const tolerance = slotSize * 0.15;
      const isHit =
        absX >= slotX - tolerance &&
        absX <= slotX + slotSize + tolerance &&
        absY >= slotY - tolerance &&
        absY <= slotY + slotSize + tolerance;

      if (isHit) {
        playPapSound();
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});

        let isTurbo = false;
        try {
          const fx = JSON.parse(myPlayer?.activeEffects || "{}");
          isTurbo = !!fx.turbo;
        } catch (e) {}

        setMatchedShapes((prev) => {
          const newMatched = [...prev, shapeIndex];
          // For every 4 pieces matched, auto-match the next piece for Turbo players
          if (isTurbo && newMatched.length % 4 === 0 && newMatched.length < 16) {
            const nextUnmatched = shapes.find((s: number) => !newMatched.includes(s));
            if (nextUnmatched !== undefined) {
              newMatched.push(nextUnmatched);
              setTimeout(() => {
                sendAction({ action: "place" });
              }, 150);
            }
          }
          return newMatched;
        });

        sendAction({ action: "place" });
      } else {
        playNegativeSound();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {},
        );
      }
    },
    [boardLayout, shapes, sendAction, myPlayer?.activeEffects, boardLocked],
  );

  return (
    <View
      ref={containerRef}
      onLayout={onContainerLayout}
      style={styles.container}
    >
      {/* Header Info */}
      <View className="items-center mt-2 mb-6">
        <Text className="text-white text-5xl font-black font-rounded text-center tracking-wider">
          {matchedShapes.length} / 16
        </Text>
      </View>

      {/* 4x4 Grid Board */}
      <View
        ref={boardRef}
        onLayout={measureLayouts}
        style={{
          width: boardSize,
          height: boardSize,
          alignSelf: "center",
        }}
        className="bg-slate-900/30 border-[6px] border-indigo-900/80 rounded-[32px] p-3 shadow-2xl flex-row flex-wrap justify-between"
      >
        {shapes.length > 0 ? (
          shapes.map((shapeIdx: number, idx: number) => {
            const isMatched = matchedShapes.includes(shapeIdx);
            return (
              <View
                key={idx}
                className={`w-[24%] h-[24%] items-center justify-center rounded-2xl mb-[1%] bg-emerald-500/50 border-[3px] border-emerald-500/40 shadow-md shadow-emerald-500/10
                  ${
                    isMatched
                      ? "bg-emerald-500/10 border-[3px] border-emerald-500/40 shadow-md shadow-emerald-500/10"
                      : "bg-black/40 border-2 border-indigo-950/60 border-dashed"
                  }
                `}
              >
                <PerfectionShape
                  shapeIdx={shapeIdx}
                  size={isMatched ? 40 : 32}
                  color={isMatched ? "#FBBF24" : "rgba(0, 0, 0, 0.77)"}
                />
              </View>
            );
          })
        ) : (
          <View className="flex-1 items-center justify-center">
            <Text className="text-indigo-300 font-bold text-lg">
              Loading Board...
            </Text>
          </View>
        )}
      </View>

      {/* Instruction */}
      <View className="my-4 items-center">
        <Text className="text-indigo-200/80 font-bold text-xs uppercase tracking-widest text-center">
          {finishedLabel
            ? finishedLabel
            : "Hold & drag shapes from the tray to their match!"}
        </Text>
      </View>

      {/* Bottom Slider / Tray */}
      <View className="w-full h-28 bg-indigo-950/40 rounded-3xl border-2 border-white/10 p-5 items-center justify-center mb-4 mt-2">
        {finishedLabel ? (
          <Text className="text-emerald-400 font-black text-xl uppercase tracking-widest text-center">
            {finishedLabel}
          </Text>
        ) : remainingShapes.length > 0 && !boardLocked ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              gap: 12,
              paddingHorizontal: 4,
              alignItems: "center",
            }}
          >
            {remainingShapes.map((shapeIdx) => {
              const panGesture = Gesture.Pan()
                .runOnJS(true)
                .minDistance(0)
                .onStart((e) => {
                  if (boardLocked) return;
                  measureLayouts();
                  setDraggingShape(shapeIdx);
                  setDragPos({ x: e.absoluteX, y: e.absoluteY });
                  dragPosRef.current = { x: e.absoluteX, y: e.absoluteY };
                })
                .onUpdate((e) => {
                  setDragPos({ x: e.absoluteX, y: e.absoluteY });
                  dragPosRef.current = { x: e.absoluteX, y: e.absoluteY };
                })
                .onEnd((e) => {
                  checkHit(
                    dragPosRef.current.x,
                    dragPosRef.current.y,
                    shapeIdx,
                  );
                  setDraggingShape(null);
                });

              return (
                <GestureDetector key={shapeIdx} gesture={panGesture}>
                  <View
                    className={`w-16 h-16 bg-white/10 rounded-2xl border-2 border-white/20 items-center justify-center active:scale-95 shadow-md ${draggingShape === shapeIdx ? "opacity-0" : "opacity-100"}`}
                  >
                    <PerfectionShape
                      shapeIdx={shapeIdx}
                      size={36}
                      color="#FBBF24"
                    />
                  </View>
                </GestureDetector>
              );
            })}
          </ScrollView>
        ) : (
          <Text className="text-emerald-400 font-black text-xl uppercase tracking-widest text-center">
            {finishedLabel ?? "PERFECT!"}
          </Text>
        )}
      </View>

      {/* Floating Active Dragging Overlay */}
      {draggingShape !== null && (
        <View
          pointerEvents="none"
          style={[
            styles.dragOverlay,
            {
              left: dragPos.x - containerPagePos.x - 32,
              top: dragPos.y - containerPagePos.y - 32,
            },
          ]}
        >
          <PerfectionShape shapeIdx={draggingShape} size={50} color="#FBBF24" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 8,
    justifyContent: "space-between",
  },
  dragOverlay: {
    position: "absolute",
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
});
