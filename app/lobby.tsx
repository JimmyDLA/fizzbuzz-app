import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { LobbyErrorBanner } from "../components/LobbyErrorBanner";
import { RetroButton } from "../components/RetroButton";
import { RetroPlayerCard } from "../components/RetroPlayerCard";
import { RoundsPicker } from "../components/RoundsPicker";
import { SettingsDropdown } from "../components/SettingsDropdown";
import { memphisShapes } from "../constants/theme";
import { colyseusService } from "../store/colyseusService";
import { findLocalPlayer } from "../utils/localPlayer";
import { clearLobbyError } from "../store/lobbySlice";
import { forwardReplace } from "../utils/screenTransitions";
import { RootState } from "../store/store";

/**
 * The HOST pill is translated up by half its height (`HOST_BADGE_STYLE`).
 * This list clips overflow, so that half has to sit inside the scroll content
 * or the first row's pill is cut off. 12 matches the Game Chart list inset
 * and clears the pill, which lays out about 22px tall. Later rows already
 * clear it with the card's bottom margin. The inset scrolls with the list.
 */
export const LOBBY_PLAYER_LIST_TOP_PADDING = 12;

export const LOBBY_PLAYER_LIST_CONTENT_STYLE = {
  paddingTop: LOBBY_PLAYER_LIST_TOP_PADDING,
};

export default function LobbyScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const {
    playerName,
    sessionId,
    players: reduxPlayers,
    roomId,
    gamePhase,
    theme,
    lobbyError,
  } = useSelector((state: RootState) => state.lobby);
  const isDark = theme === "dark";

  const players: any[] = reduxPlayers.length > 0 ? reduxPlayers : [];
  const myPlayer = findLocalPlayer(players, sessionId, playerName);
  const isReady = myPlayer?.isReady || false;

  useEffect(() => {
    if (gamePhase === "chart") {
      forwardReplace(router, "/chart");
    }
  }, [gamePhase]);

  const handleReadyToggle = () => {
    colyseusService.sendReady(!isReady);
  };

  const handleLeave = () => {
    colyseusService.disconnect();
    router.back();
  };

  const renderBackgroundDebris = () => {
    return memphisShapes.map((shape, i) => {
      const transform = shape.rotate ? [{ rotate: shape.rotate }] : [];
      if (shape.type === "dots") {
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              top: shape.top as any,
              left: shape.left as any,
              opacity: 0.15,
            }}
          >
            <Text
              className={`font-black tracking-widest text-lg ${isDark ? "text-zinc-700" : "text-black"}`}
            >
              •••••{"\n"}•••••{"\n"}•••••
            </Text>
          </View>
        );
      }
      return (
        <View
          key={i}
          style={{
            position: "absolute",
            top: shape.top as any,
            left: shape.left as any,
            width: shape.size,
            height: shape.size,
            borderRadius: shape.type === "circle" ? 999 : 4,
            borderWidth: 2,
            borderColor: isDark ? "#ffffff" : "#000000",
            transform: transform as any,
            opacity: 0.4,
          }}
          className={shape.color}
        />
      );
    });
  };

  return (
    <View
      style={StyleSheet.absoluteFillObject}
      className={`${isDark ? "bg-zinc-950" : "bg-amber-50"} justify-center pt-16`}
    >
      {renderBackgroundDebris()}

      {/* Settings Dropdown Button */}
      <SettingsDropdown
        style={{ position: "absolute", top: 50, right: 24, zIndex: 10 }}
      />

      <View className="items-center mb-8 px-6 mt-6">
        <View
          style={{ borderColor: isDark ? "#ffffff" : "#000000" }}
          className={`${isDark ? "bg-yellow-600 shadow-[4px_4px_0px_0px_rgba(255,255,255,1)]" : "bg-yellow-400 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"} border-4 px-10 py-3 rounded-2xl rotate-[-1.5deg]`}
        >
          <Text className="text-3xl font-black text-black tracking-wider uppercase text-center">
            ROOM: {roomId || "..."}
          </Text>
        </View>

        <View className="px-6  mt-5">
          <RoundsPicker isHost={!!myPlayer?.isHost} />
        </View>
        <Text
          className={`font-black text-lg uppercase tracking-widest ${isDark ? "text-white" : "text-black"}`}
        >
          WAITING FOR PLAYERS
        </Text>
      </View>

      <ScrollView
        testID="lobby-player-list"
        className="flex-1 mb-6 px-6"
        contentContainerStyle={LOBBY_PLAYER_LIST_CONTENT_STYLE}
        showsVerticalScrollIndicator={false}
      >
        {players.map((p: any) => (
          <RetroPlayerCard
            key={p.id}
            name={p.name}
            isMe={p.id === myPlayer?.id}
            isHost={p.isHost}
            isReady={p.isReady}
            isConnected={p.isConnected !== false}
          />
        ))}
      </ScrollView>

      <View className="pb-10 pt-4 px-6">
        {lobbyError && (
          <LobbyErrorBanner
            message={lobbyError.message}
            onDismiss={() => dispatch(clearLobbyError())}
          />
        )}
        <RetroButton
          title={isReady ? "CANCEL READY" : "READY UP!"}
          variant={isReady ? "secondary" : "success"}
          onPress={handleReadyToggle}
        />
        <RetroButton
          title="LEAVE ROOM"
          variant="danger"
          onPress={handleLeave}
        />
      </View>
    </View>
  );
}
