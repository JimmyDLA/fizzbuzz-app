import { useState } from "react";
import { ScrollView, Text, View, type LayoutChangeEvent } from "react-native";
import { useOnlineNameMask } from "../hooks/useOnlineNameMask";
import { userIdForSession } from "../utils/moderation";
import { PlayerModerationActions } from "./moderation/PlayerModerationActions";
import { ScoreBarRow } from "./ScoreBarRow";
import {
  BAR_STUB,
  BAR_TRACK_GUTTER,
  barLength,
  barRowMetrics,
  rowIsViewer,
  rowsForBars,
  topScore,
  type PodiumEntry,
  type StandingEntry,
} from "../utils/rounds";

/**
 * One horizontal bar per player, 1st at the top. Header and footer stay
 * outside this view so they remain fixed if the list has to scroll.
 */
export function StandingsBars({
  standings,
  podium,
  sessionId,
  isDark,
  reduceMotion,
  players,
}: {
  standings: readonly StandingEntry[];
  podium: readonly PodiumEntry[];
  sessionId: string;
  isDark: boolean;
  reduceMotion: boolean | null;
  players?: readonly { id?: string; userId?: string | null; name?: string }[];
}) {
  const rows = rowsForBars(standings, podium);
  const { visibleNameFor } = useOnlineNameMask();
  const metrics = barRowMetrics(rows.length);
  const [track, setTrack] = useState<number | null>(null);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.max(BAR_STUB, event.nativeEvent.layout.width - BAR_TRACK_GUTTER);
    setTrack((current) => (current != null && Math.abs(current - next) < 0.5 ? current : next));
  };

  if (rows.length === 0) {
    return (
      <View className="flex-1 items-center justify-center px-6" onLayout={onLayout}>
        <Text
          className={`font-black text-xl uppercase tracking-widest text-center ${isDark ? "text-white" : "text-black"}`}
        >
          No standings
        </Text>
      </View>
    );
  }

  const leader = topScore(rows);
  const play = track != null && reduceMotion !== null;

  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        <View style={{ gap: metrics.rowGap }}>
          {rows.map((row, index) => (
            <ScoreBarRow
              key={`${row.place}:${row.sessionId}`}
              row={row}
              index={index}
              rowCount={rows.length}
              length={track == null ? BAR_STUB : barLength(row.points, leader, track, BAR_STUB)}
              play={play}
              metrics={metrics}
              isYou={rowIsViewer(row, sessionId)}
              isDark={isDark}
              reduceMotion={reduceMotion === true}
              displayName={visibleNameFor(userIdForSession(players, row.sessionId), row.name)}
              actions={
                <PlayerModerationActions
                  userId={userIdForSession(players, row.sessionId)}
                  displayName={row.name}
                  isSelf={rowIsViewer(row, sessionId)}
                  compact
                />
              }
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
