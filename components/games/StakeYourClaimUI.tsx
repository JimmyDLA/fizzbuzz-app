import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { RootState } from "../../store/store";
import { findLocalPlayer } from "../../utils/localPlayer";
import { showsStakeYourClaimUi } from "../../utils/roundSurface";
import { playButtonClickSound } from "../../utils/sound";
import {
  REVEAL_WINDOW_MS,
  boardPixelSize,
  canClaimSection,
  cellFaces,
  cellLineInk,
  claimBlockedAfterReconnect,
  claimLockAfterPayload,
  PICK_STAKE_TOTAL_MS,
  fitClaimBoard,
  markerInitials,
  pickStakeCue,
  pickStakeCueKey,
  pickMessage,
  playerColor,
  revealFrame,
  scoreChips,
  sectionAtPoint,
  sectionFill,
  revealBadgeCell,
  revealBadgeCopy,
  stakeViewForPlayer,
  visibleClaimMarkers,
  wallInk,
  type MarkerPlacement,
  type ScoreChip,
  type StakePayload,
} from "../../utils/stakeYourClaim";
import { useGameData } from "./useGameData";

const SHADOW = 4;

function TimerPill({
  value,
  live,
  isDark,
}: {
  value: number;
  live: boolean;
  isDark: boolean;
}) {
  return (
    <View style={{ width: 76, height: 40 }}>
      <View
        style={[
          StyleSheet.absoluteFillObject,
          { borderRadius: 999, top: SHADOW, left: SHADOW },
        ]}
        className={isDark ? "bg-white" : "bg-black"}
      />
      <View
        style={{
          height: "100%",
          borderRadius: 999,
          borderWidth: 3,
          borderColor: isDark ? "#ffffff" : "#000000",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 4,
          transform: [{ translateY: -2 }, { translateX: -2 }],
        }}
        className={live ? "bg-rose-400" : "bg-rose-300"}
      >
        <Ionicons name="time" size={14} color="#000" />
        <Text className="text-black font-black text-lg font-mono">
          {Math.max(0, Math.floor(value))}
        </Text>
      </View>
    </View>
  );
}

function ScoreChipView({
  chip,
  wide,
  isDark,
}: {
  chip: ScoreChip;
  wide: boolean;
  isDark: boolean;
}) {
  return (
    <View style={{ maxWidth: wide ? 156 : 86, minWidth: wide ? 0 : 64 }}>
      <View
        style={[
          StyleSheet.absoluteFillObject,
          { borderRadius: 12, top: 3, left: 3 },
        ]}
        className={isDark ? "bg-white" : "bg-black"}
      />
      <View
        style={{
          borderRadius: 12,
          borderWidth: 3,
          borderColor: isDark ? "#ffffff" : "#000000",
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingLeft: 3,
          paddingRight: 8,
          paddingVertical: 3,
          transform: [{ translateY: -2 }, { translateX: -2 }],
        }}
        className={isDark ? "bg-zinc-800" : "bg-white"}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: chip.color,
            borderWidth: 2,
            borderColor: isDark ? "#ffffff" : "#000000",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            className="text-black font-black"
            style={{ fontSize: chip.short.length > 1 ? 8 : 11 }}
          >
            {chip.short.slice(0, 2)}
          </Text>
        </View>
        <View style={{ flexShrink: 1 }}>
          {wide && (
            <Text
              numberOfLines={1}
              className={`font-black text-[10px] uppercase ${isDark ? "text-white" : "text-black"}`}
            >
              {chip.label}
            </Text>
          )}
          <Text
            className="text-yellow-400 font-black text-base"
            style={{
              textShadowColor: "#000000",
              textShadowOffset: { width: 1, height: 1 },
              textShadowRadius: 0,
            }}
          >
            {chip.score}
          </Text>
        </View>
      </View>
    </View>
  );
}

function ScoreBar({
  chips,
  timer,
  live,
  isDark,
}: {
  chips: ScoreChip[];
  timer: number;
  live: boolean;
  isDark: boolean;
}) {
  const flank = chips.length === 2 || chips.length === 4;
  if (!flank) {
    return (
      <View style={{ alignItems: "center", gap: 6, paddingHorizontal: 4 }}>
        <TimerPill value={timer} live={live} isDark={isDark} />
        <View className="flex-row flex-wrap justify-center gap-2">
          {chips.map((chip) => (
            <ScoreChipView
              key={chip.key}
              chip={chip}
              wide={false}
              isDark={isDark}
            />
          ))}
        </View>
      </View>
    );
  }
  const mid = Math.ceil(chips.length / 2);
  const left = chips.slice(0, mid);
  const right = chips.slice(mid);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 4,
      }}
    >
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "flex-end",
          gap: 8,
        }}
      >
        {left.map((chip) => (
          <ScoreChipView
            key={chip.key}
            chip={chip}
            wide={chips.length <= 2}
            isDark={isDark}
          />
        ))}
      </View>
      <TimerPill value={timer} live={live} isDark={isDark} />
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "flex-start",
          gap: 8,
        }}
      >
        {right.map((chip) => (
          <ScoreChipView
            key={chip.key}
            chip={chip}
            wide={chips.length <= 2}
            isDark={isDark}
          />
        ))}
      </View>
    </View>
  );
}

function gridLines(
  cells: readonly number[],
  cols: number,
  rows: number,
  wall: number,
  cell: number,
) {
  const lines: {
    key: string;
    left: number;
    top: number;
    width: number;
    height: number;
  }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      const sectionId = cells[index];
      if (col + 1 < cols && cells[index + 1] === sectionId) {
        lines.push({
          key: `v-${index}`,
          left: wall + (col + 1) * cell - 0.5,
          top: wall + row * cell,
          width: 1,
          height: cell,
        });
      }
      if (row + 1 < rows && cells[index + cols] === sectionId) {
        lines.push({
          key: `h-${index}`,
          left: wall + col * cell,
          top: wall + (row + 1) * cell - 0.5,
          width: cell,
          height: 1,
        });
      }
    }
  }
  return lines;
}

export function StakeYourClaimUI() {
  const {
    players,
    selectedPlayers,
    timer,
    myPlayer,
    sendAction,
    playerName,
    isPractice,
  } = useGameData();
  const gameType = useSelector(
    (state: RootState) => state.lobby.currentGameType,
  );
  const isDark =
    useSelector((state: RootState) => state.lobby.theme) === "dark";
  const reduceMotion = useReduceMotion() === true;
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [lock, setLock] = useState<{ round: number; sectionId: number } | null>(
    null,
  );
  const [blockedRound, setBlockedRound] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [cueElapsed, setCueElapsed] = useState(0);
  const previousYourPick = useRef<number | null | undefined>(undefined);
  const lockRef = useRef<{ round: number; sectionId: number } | null>(null);
  const sessionId = useSelector((state: RootState) => state.lobby.sessionId);
  const namedViewer = findLocalPlayer(
    players as { id: string; name: string }[],
    sessionId,
    playerName,
  );
  // Practice can fall back when the sandbox name does not match. A live
  // spectator must not inherit another seat and send a claim for them.
  const viewer = namedViewer ?? (isPractice ? myPlayer : null);
  const wasConnected = useRef(viewer?.isConnected !== false);

  const viewerId = viewer?.id ?? null;
  const viewerConnected = viewer?.isConnected !== false;
  const viewerSelected = viewerId != null && selectedPlayers.includes(viewerId);
  const view = useMemo(
    () => stakeViewForPlayer(players, selectedPlayers, viewerId),
    [players, selectedPlayers, viewerId],
  );
  const payload: StakePayload | null = view?.payload ?? null;
  const owned = view?.owned === true;

  useEffect(() => {
    if (!payload || !owned) {
      previousYourPick.current = payload?.yourPick ?? null;
      lockRef.current = null;
      setLock(null);
      return;
    }
    const prior = previousYourPick.current;
    previousYourPick.current = payload.yourPick;
    setLock((current) => {
      const next = claimLockAfterPayload(
        current,
        {
          phase: payload.phase,
          round: payload.round,
          yourPick: payload.yourPick,
        },
        prior,
      );
      lockRef.current = next;
      if (
        current?.round === next?.round &&
        current?.sectionId === next?.sectionId
      )
        return current;
      return next;
    });
  }, [owned, payload]);

  useEffect(() => {
    const blocked = claimBlockedAfterReconnect({
      wasConnected: wasConnected.current,
      connected: viewerConnected,
      phase: payload?.phase ?? "",
      yourPick: payload?.yourPick ?? null,
      round: payload?.round ?? 0,
    });
    wasConnected.current = viewerConnected;
    setBlockedRound((current) => {
      if (payload && current !== null && payload.round !== current)
        return blocked;
      if (blocked !== null) return blocked;
      return current;
    });
  }, [viewerConnected, payload]);

  useEffect(() => {
    if (payload?.phase !== "reveal" || reduceMotion) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const next = Date.now() - started;
      setElapsed(next);
      if (next < REVEAL_WINDOW_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [payload?.phase, payload?.round, reduceMotion]);

  const cueKey = pickStakeCueKey(payload?.phase ?? "", payload?.round ?? 0);
  useEffect(() => {
    if (!cueKey) {
      setCueElapsed(0);
      return;
    }
    const started = Date.now();
    setCueElapsed(0);
    let frame = 0;
    const tick = () => {
      const next = Date.now() - started;
      setCueElapsed(next);
      if (next < PICK_STAKE_TOTAL_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [cueKey]);

  const metrics = useMemo(() => {
    const framePad = 8;
    if (area.width < framePad + 8 || area.height < framePad + 8) return null;
    return fitClaimBoard(
      area.width - framePad,
      area.height - framePad,
      payload?.cols,
      payload?.rows,
    );
  }, [area.width, area.height, payload?.cols, payload?.rows]);

  const faces = useMemo(() => {
    if (!payload || !metrics) return [];
    return cellFaces(payload.cells, metrics);
  }, [payload, metrics]);

  const viewerSection =
    payload == null
      ? null
      : payload.phase === "picking" ||
          payload.phase === "reveal" ||
          payload.phase === "gameover"
        ? typeof payload.yourPick === "number"
          ? payload.yourPick
          : lock?.round === payload.round
            ? lock.sectionId
            : null
        : null;
  const lockedSection = payload?.phase === "picking" ? viewerSection : null;

  const showReveal =
    payload?.phase === "reveal" || payload?.phase === "gameover";
  const frame = showReveal
    ? revealFrame(
        payload?.phase === "gameover" ? REVEAL_WINDOW_MS : elapsed,
        reduceMotion || payload?.phase === "gameover",
      )
    : null;

  const markers = useMemo(() => {
    if (!payload) return [];
    return visibleClaimMarkers({
      phase: payload.phase,
      cells: payload.cells,
      cols: payload.cols,
      picks: payload.picks,
      viewerId: owned ? viewerId : null,
      viewerSection: owned ? viewerSection : null,
      playerOrder: selectedPlayers,
    });
  }, [payload, owned, viewerId, viewerSection, selectedPlayers]);

  const chips = useMemo(
    () =>
      scoreChips({
        mode: gameType,
        players,
        selectedIds: selectedPlayers,
        scores: payload?.scores ?? {},
        viewerId,
      }),
    [gameType, players, selectedPlayers, payload?.scores, viewerId],
  );

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const player of players) map.set(player.id, player.name || "?");
    return map;
  }, [players]);

  const onPressBoard = (locationX: number, locationY: number) => {
    if (!payload || !metrics || !owned) return;
    const sectionId = sectionAtPoint(
      payload.cells,
      metrics,
      locationX,
      locationY,
    );
    const message = pickMessage(sectionId);
    if (!message) return;
    if (lockRef.current?.round === payload.round) return;
    const allowed = canClaimSection({
      phase: payload.phase,
      yourPick: payload.yourPick,
      lockedSection,
      viewerSelected,
      viewerConnected,
      blockedRound,
      round: payload.round,
    });
    if (!allowed) return;
    const nextLock = { round: payload.round, sectionId: message.sectionId };
    lockRef.current = nextLock;
    setLock(nextLock);
    sendAction(message);
    playButtonClickSound();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const pixels = metrics ? boardPixelSize(metrics) : null;
  const lines =
    frame?.showGridLines && payload && metrics
      ? gridLines(
          payload.cells,
          metrics.cols,
          metrics.rows,
          metrics.wall,
          metrics.cellWidth,
        )
      : [];

  const ink = wallInk(isDark);

  if (
    !showsStakeYourClaimUi({
      isPractice,
      viewerId,
      selectedPlayers,
    })
  ) {
    return null;
  }

  return (
    <View className="flex-1 pt-1 pb-2">
      <Text
        className={`text-center font-black uppercase tracking-widest ${isDark ? "text-white" : "text-black"} text-2xl`}
        style={{
          textShadowColor: isDark ? "#ec4899" : "#facc15",
          textShadowOffset: { width: 2, height: 2 },
          textShadowRadius: 0,
        }}
      >
        {payload ? `ROUND ${payload.round}/${payload.rounds}` : "ROUND"}
      </Text>
      <View className="mt-2">
        <ScoreBar
          chips={chips}
          timer={timer}
          live={payload?.phase === "picking"}
          isDark={isDark}
        />
      </View>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          marginTop: 6,
        }}
        onLayout={(event) => {
          const nextWidth = Math.round(event.nativeEvent.layout.width);
          const nextHeight = Math.round(event.nativeEvent.layout.height);
          setArea((prev) =>
            prev.width === nextWidth && prev.height === nextHeight
              ? prev
              : { width: nextWidth, height: nextHeight },
          );
        }}
      >
        {!payload || !metrics || !pixels ? (
          <Text
            className={`font-black uppercase tracking-widest ${isDark ? "text-white" : "text-black"}`}
          >
            WAITING FOR THE BOARD
          </Text>
        ) : (
          <View
            style={{
              width: pixels.width + SHADOW,
              height: pixels.height + SHADOW,
            }}
          >
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFillObject,
                { borderRadius: 16, top: SHADOW, left: SHADOW },
              ]}
              className={isDark ? "bg-white" : "bg-black"}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stake your claim board"
              onPress={(event) =>
                onPressBoard(
                  event.nativeEvent.locationX,
                  event.nativeEvent.locationY,
                )
              }
              style={{
                width: pixels.width,
                height: pixels.height,
                backgroundColor: ink,
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              {faces.map((face) => (
                <View
                  key={face.index}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: face.x,
                    top: face.y,
                    width: Math.max(0, face.width),
                    height: Math.max(0, face.height),
                    backgroundColor: sectionFill(
                      face.sectionId,
                      viewerSection !== null &&
                        face.sectionId === viewerSection,
                    ),
                  }}
                />
              ))}
              {lines.map((line) => (
                <View
                  key={line.key}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: line.left,
                    top: line.top,
                    width: line.width,
                    height: line.height,
                    backgroundColor: cellLineInk(isDark),
                  }}
                />
              ))}
              {markers.map((marker) => (
                  <ClaimMarker
                    key={`${marker.playerId}-${marker.cellIndex}`}
                    marker={marker}
                    metricsWall={metrics.wall}
                    cell={metrics.cellWidth}
                    color={playerColor(
                      Math.max(0, selectedPlayers.indexOf(marker.playerId)),
                    )}
                    label={
                      markerInitials([names.get(marker.playerId) ?? "?"])[0]
                    }
                    share={
                      markers.filter(
                        (item) => item.cellIndex === marker.cellIndex,
                      ).length
                    }
                    borderColor={ink}
                  />
                ))}
              {showReveal &&
                frame?.showTally &&
                payload.sections?.map((section) => {
                  if (!frame) return null;
                  const markerHere = markers.find(
                    (marker) =>
                      marker.sectionId === section.id &&
                      marker.playerId === viewerId,
                  );
                  const anchor = revealBadgeCell(
                    payload.cells,
                    payload.cols,
                    section.id,
                    markerHere?.cellIndex ?? null,
                  );
                  if (!anchor) return null;
                  const copy = revealBadgeCopy({
                    cellCount: section.cellCount,
                    tally: frame.tally,
                    showLabels: frame.showLabels,
                    rank: section.rank,
                    points: section.points,
                  });
                  const width = Math.max(18, metrics.cellWidth - 4);
                  const height = Math.max(
                    16,
                    Math.min(metrics.cellHeight - 4, copy.detail ? 34 : 22),
                  );
                  const left =
                    metrics.wall + anchor.col * metrics.cellWidth + 2;
                  const top =
                    metrics.wall + anchor.row * metrics.cellHeight + 2;
                  return (
                    <View
                      key={`badge-${section.id}`}
                      pointerEvents="none"
                      style={{
                        position: "absolute",
                        left,
                        top,
                        width,
                        height,
                        borderRadius: 8,
                        borderWidth: 2,
                        borderColor: ink,
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 8,
                        paddingHorizontal: 1,
                      }}
                      className="bg-yellow-400"
                    >
                      <Text
                        className="text-black font-black"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.6}
                        style={{
                          fontSize: copy.detail ? 12 : 14,
                          lineHeight: copy.detail ? 14 : 16,
                        }}
                      >
                        {copy.count}
                      </Text>
                      {copy.detail && (
                        <Text
                          className="text-black font-black"
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.55}
                          style={{ fontSize: 9, lineHeight: 11 }}
                        >
                          {copy.detail}
                        </Text>
                      )}
                    </View>
                  );
                })}
            </Pressable>
            <PickStakeOverlay
              cue={pickStakeCue({
                phase: payload.phase,
                elapsedMs: cueElapsed,
                reduceMotion,
              })}
              width={pixels.width}
              height={pixels.height}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const OUTLINE = [
  [-3, 0],
  [3, 0],
  [0, -3],
  [0, 3],
  [-2, -2],
  [2, -2],
  [-2, 2],
  [2, 2],
] as const;

function PickStakeOverlay({
  cue,
  width,
  height,
}: {
  cue: { text: string; opacity: number; visible: boolean; pointerEvents: "none" };
  width: number;
  height: number;
}) {
  if (!cue.visible) return null;
  const type = {
    fontSize: Math.max(28, Math.min(42, width * 0.12)),
    fontWeight: "900" as const,
    letterSpacing: 0.5,
    textAlign: "center" as const,
    textTransform: "none" as const,
  };
  return (
    <View
      pointerEvents={cue.pointerEvents}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width,
        height,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 12,
        opacity: cue.opacity,
      }}
    >
      {OUTLINE.map(([x, y]) => (
        <Text
          key={`${x}:${y}`}
          pointerEvents="none"
          style={{
            ...type,
            position: "absolute",
            color: "#000000",
            transform: [{ translateX: x }, { translateY: y }],
          }}
        >
          {cue.text}
        </Text>
      ))}
      <Text pointerEvents="none" className="font-black" style={{ ...type, color: "#ffffff" }}>
        {cue.text}
      </Text>
    </View>
  );
}

function ClaimMarker({
  marker,
  metricsWall,
  cell,
  color,
  label,
  share,
  borderColor,
}: {
  marker: MarkerPlacement;
  metricsWall: number;
  cell: number;
  color: string;
  label: string;
  share: number;
  borderColor: string;
}) {
  const diameter = Math.max(
    12,
    Math.min(share > 1 ? 16 : 24, Math.floor(cell * (share > 1 ? 0.36 : 0.58))),
  );
  const cx = metricsWall + (marker.col + 0.5 + marker.dx) * cell;
  const cy = metricsWall + (marker.row + 0.5 + marker.dy) * cell;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: cx - diameter / 2,
        top: cy - diameter / 2,
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        backgroundColor: color,
        borderWidth: 2,
        borderColor,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 4,
      }}
    >
      <Text
        className="text-black font-black"
        style={{
          fontSize:
            label.length > 1
              ? Math.max(7, diameter * 0.32)
              : Math.max(9, diameter * 0.42),
        }}
      >
        {label.slice(0, 2)}
      </Text>
    </View>
  );
}
