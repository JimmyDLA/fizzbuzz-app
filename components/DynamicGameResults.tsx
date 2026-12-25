import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { useOnlineNameMask } from "../hooks/useOnlineNameMask";
import { selectRoundIsBetting } from "../store/selectors";
import { RootState } from "../store/store";
import { resultPayoutLabel, type ResultPayoutSource } from "../utils/betting";
import { avatarColorFor } from "../utils/friends";
import {
  isTwoVTwoTeamResult,
  parseGameResult,
  resultAvatarInitial,
  twoVTwoTeams,
  type TwoVTwoTeamResult,
} from "../utils/gameResults";
import { findLocalPlayer } from "../utils/localPlayer";
import { userIdForSession } from "../utils/moderation";
import { PlayerModerationActions } from "./moderation/PlayerModerationActions";

export function DynamicGameResults({ rawData }: { rawData: string }) {
  const lobby = useSelector((state: RootState) => state.lobby);
  const isBettingRound = useSelector(selectRoundIsBetting);
  const theme = lobby.theme || "light";
  const isDark = theme === "dark";
  const payoutSource: ResultPayoutSource = {
    isBettingRound,
    phase: lobby.gamePhase,
    bettingPot: lobby.bettingPot,
    bettingRefunded: lobby.bettingRefunded,
    bettingPayout: lobby.bettingPayout,
    players: lobby.players,
  };
  const payoutFor = (item: { playerId?: string; playerName?: string } | null | undefined) =>
    resultPayoutLabel(
      { playerId: item?.playerId, playerName: item?.playerName },
      payoutSource,
    );
  const { visibleNameFor } = useOnlineNameMask();
  const me = findLocalPlayer(lobby.players, lobby.sessionId, lobby.playerName);
  const visibleResultName = (item: { playerId?: string; playerName?: string } | null | undefined) =>
    visibleNameFor(userIdForSession(lobby.players, item?.playerId), item?.playerName ?? "");

  const data = parseGameResult(rawData);
  if (!data) return null;

  const renderTeamResults = (teams: TwoVTwoTeamResult[]) => {
    return (
      <View className="w-full">
        <Text
          className={`font-black text-lg mt-1 mb-4 text-center uppercase tracking-widest ${isDark ? "text-zinc-400" : "text-black"}`}
        >
          {typeof data.title === "string" ? data.title : ""}
        </Text>
        <View className="flex-col gap-3">
          {teams.map((team) => {
            const containerClass = team.isWinner
              ? isDark
                ? "bg-emerald-600/90 border-2 border-emerald-400"
                : "bg-emerald-400 border-2 border-black"
              : isDark
                ? "bg-zinc-950 border-2 border-zinc-800"
                : "bg-red-300 border-2 border-black";
            const nameClass = team.isWinner
              ? isDark
                ? "text-emerald-300"
                : "text-black"
              : isDark
                ? "text-slate-400"
                : "text-black";
            const labelClass = team.isWinner
              ? isDark
                ? "text-yellow-300"
                : "text-black"
              : isDark
                ? "text-slate-400"
                : "text-black";
            const memberScoreClass = isDark ? "text-white" : "text-black";

            return (
              <View
                key={`team-${team.teamIndex}-${team.teamLabel}`}
                className={`px-5 py-4 rounded-[24px] border-3 ${containerClass}`}
              >
                <View className="flex-row items-center justify-between mb-3">
                  <Text className={`font-black text-lg uppercase tracking-widest ${nameClass}`}>
                    {team.teamLabel}
                  </Text>
                  {team.isWinner ? (
                    <View
                      className={`px-3 py-1 rounded-full border-2 ${isDark ? "bg-emerald-400 border-emerald-200" : "bg-yellow-300 border-black"}`}
                    >
                      <Text className="font-black text-xs uppercase tracking-widest text-black">
                        WINNER
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View className="flex-col gap-2 mb-3">
                  {team.members.map((member) => {
                    const visibleName = visibleResultName(member);
                    const userId = userIdForSession(lobby.players, member.playerId);
                    return (
                      <View
                        key={member.playerId}
                        className="flex-row items-center min-w-0"
                      >
                        <View
                          className="w-9 h-9 rounded-full border-2 items-center justify-center mr-3"
                          style={{
                            backgroundColor: avatarColorFor(userId || member.playerId),
                            borderColor: isDark ? "#ffffff" : "#000000",
                          }}
                        >
                          <Text className="font-black text-black text-sm">
                            {resultAvatarInitial(visibleName)}
                          </Text>
                        </View>
                        <Text
                          className={`font-black text-base uppercase flex-1 min-w-0 ${nameClass}`}
                          numberOfLines={1}
                        >
                          {visibleName}
                        </Text>
                        {member.scoreLabel ? (
                          <Text
                            className={`font-black text-sm tracking-wider text-right shrink-0 ml-2 ${memberScoreClass}`}
                            numberOfLines={1}
                          >
                            {member.scoreLabel}
                          </Text>
                        ) : null}
                        <View className="shrink-0 ml-1">
                          <PlayerModerationActions
                            userId={userId}
                            displayName={member.playerName ?? ""}
                            isSelf={member.playerId === me?.id}
                            compact
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
                <View className="flex-row items-end justify-between">
                  <Text className={`font-black text-xs uppercase tracking-widest ${labelClass}`}>
                    Team Score
                  </Text>
                  <Text
                    className={`font-black text-sm tracking-wider text-right ${labelClass}`}
                    numberOfLines={2}
                  >
                    {team.teamScoreLabel}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderLeaderboard = () => {
    const leaderboard = Array.isArray(data.leaderboard) ? data.leaderboard : [];
    return (
      <View className="w-full">
        <Text
          className={`font-black text-lg mt-1 mb-4 text-center uppercase tracking-widest ${isDark ? "text-zinc-400" : "text-black"}`}
        >
          {typeof data.title === "string" ? data.title : ""}
        </Text>
        <View className="flex-col gap-3 ">
          {leaderboard.map((item: any, idx: number) => {
            const payoutLabel = payoutFor(item);
            const containerClass = item.isWinner
              ? isDark
                ? "bg-emerald-600/90 border-2 border-emerald-400"
                : "bg-emerald-400 border-2 border-black"
              : isDark
                ? "bg-zinc-950 border-2 border-zinc-800"
                : "bg-red-300 border-2 border-black";

            const numClass = item.isWinner
              ? isDark
                ? "text-emerald-100"
                : "text-black"
              : isDark
                ? "text-white/30"
                : "text-black";

            const nameClass = item.isWinner
              ? isDark
                ? "text-emerald-300"
                : "text-black"
              : isDark
                ? "text-slate-400"
                : "text-black";

            const labelClass = item.isWinner
              ? isDark
                ? "text-yellow-300"
                : "text-black"
              : isDark
                ? "text-slate-400"
                : "text-black";

            return (
              <View
                key={item.playerId}
                className={`flex-row justify-between items-center px-5 py-3 rounded-[24px] border-3 ${containerClass}`}
              >
                <View
                  className={
                    payoutLabel
                      ? "flex-row items-center flex-1 min-w-0 pr-4"
                      : "flex-row items-center flex-1 pr-4"
                  }
                >
                  <Text className={`font-black text-xl w-8 ${numClass}`}>
                    {idx + 1}
                  </Text>
                  {payoutLabel ? (
                    <View className="flex-1 flex-row items-center min-w-0">
                      <Text
                        className={`font-black text-lg uppercase shrink min-w-0 ${nameClass}`}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={{ flexShrink: 1, minWidth: 0 }}
                      >
                        {visibleResultName(item)}
                      </Text>
                      <Text
                        className={`font-black text-lg shrink-0 ml-1.5 ${nameClass}`}
                        numberOfLines={1}
                        style={{ flexShrink: 0 }}
                      >
                        {payoutLabel}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      className={`font-black text-lg uppercase flex-1 ${nameClass}`}
                      numberOfLines={1}
                    >
                      {visibleResultName(item)}
                    </Text>
                  )}
                </View>
                <PlayerModerationActions
                  userId={userIdForSession(lobby.players, item.playerId)}
                  displayName={item.playerName ?? ""}
                  isSelf={item.playerId === me?.id}
                  compact
                />
                <View className="items-end justify-center max-w-[50%] shrink-0">
                  <Text
                    className={`font-black text-xs tracking-wider text-right ${labelClass}`}
                    numberOfLines={2}
                  >
                    {item.scoreLabel}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderTimeline = () => {
    const timeline = Array.isArray(data.timeline) ? data.timeline : [];
    return (
      <View className="w-full">
        <Text
          className={`font-black text-lg mt-1 mb-4 text-center uppercase tracking-widest ${isDark ? "text-zinc-400" : "text-black"}`}
        >
          {typeof data.title === "string" ? data.title : ""}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="flex-col w-[100%]"
        >
          <View className="flex-col w-[100%] gap-3">
            {timeline.map((item: any) => {
              const payoutLabel = payoutFor(item);
              const containerClass = item.isWinner
                ? isDark
                  ? "bg-emerald-600/40 border-2 border-emerald-500/50"
                  : "bg-emerald-400 border-2 border-black"
                : isDark
                  ? "bg-zinc-950 border-2 border-zinc-800"
                  : "bg-red-300 border-2 border-black";

              const nameClass = item.isWinner
                ? isDark
                  ? "text-emerald-300"
                  : "text-black"
                : isDark
                  ? "text-slate-400"
                  : "text-black";

              return (
                <View
                  key={item.playerId}
                  className={`w-[100%] justify-items-start px-4 py-3 rounded-2xl border-3 ${containerClass}`}
                >
                  {payoutLabel ? (
                    <View className="flex-row items-center mb-2 min-w-0 max-w-full">
                      <Text
                        className={`font-black text-sm uppercase shrink min-w-0 ${nameClass}`}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={{ flexShrink: 1, minWidth: 0 }}
                      >
                        {visibleResultName(item)}
                      </Text>
                      <Text
                        className={`font-black text-sm shrink-0 ml-1.5 ${nameClass}`}
                        numberOfLines={1}
                        style={{ flexShrink: 0 }}
                      >
                        {payoutLabel}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      className={`font-black text-sm uppercase w-24 mb-2 ${nameClass}`}
                      numberOfLines={1}
                    >
                      {visibleResultName(item)}
                    </Text>
                  )}
                  <PlayerModerationActions
                    userId={userIdForSession(lobby.players, item.playerId)}
                    displayName={item.playerName ?? ""}
                    isSelf={item.playerId === me?.id}
                    compact
                  />
                  <View className="flex-row gap-2">
                    {(Array.isArray(item.events) ? item.events : []).map((ev: any, eIdx: number) => (
                      <View
                        key={eIdx}
                        className={`w-10 h-12 rounded-xl border-2 items-center justify-center ${ev.success ? "bg-emerald-500 border-black" : "bg-red-400 border-black"}`}
                      >
                        <Text className="text-black font-black text-[9px] mb-1">
                          {ev.label}
                        </Text>
                        <Ionicons
                          name={ev.success ? "checkmark" : "close"}
                          size={14}
                          color="#000000"
                        />
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );
  };

  if (isTwoVTwoTeamResult(data)) {
    const teams = twoVTwoTeams(data);
    if (teams) return renderTeamResults(teams);
  }

  switch (data.type) {
    case "leaderboard":
    case "elimination":
      return renderLeaderboard();
    case "timeline":
      return renderTimeline();
    default:
      return null;
  }
}
