import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { PartyScreen } from "../components/PartyScreen";
import { RetroButton } from "../components/RetroButton";
import { RetroInput } from "../components/RetroInput";
import { useScreenBack } from "../hooks/useScreenBack";
import { colyseusService } from "../store/colyseusService";
import { setPlayerName } from "../store/lobbySlice";
import { RootState } from "../store/store";
import { MODE_SELECT_ROUTE, multiplayerModel } from "../utils/modeSelect";

export default function MultiplayerScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const onBack = useScreenBack(MODE_SELECT_ROUTE);
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [mode, setMode] = useState<"home" | "host" | "join">("home");
  const { gameMode, theme } = useSelector((state: RootState) => state.lobby);
  const model = multiplayerModel({
    gameMode,
    theme: theme === "dark" ? "dark" : "light",
  });

  const handleHost = async () => {
    if (!name.trim()) return alert("Please enter your name!");
    dispatch(setPlayerName(name.trim()));
    try {
      const id = await colyseusService.connectAsHost(name.trim());
      router.push({ pathname: "/lobby", params: { action: "host", code: id } });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to create room.";
      alert(message);
    }
  };

  const handleJoin = async () => {
    if (!name.trim()) return alert("Please enter your name!");
    if (!roomCode.trim()) return alert("Please enter a room code!");
    dispatch(setPlayerName(name.trim()));
    try {
      const id = await colyseusService.connectAsJoin(roomCode, name.trim());
      router.push({ pathname: "/lobby", params: { action: "join", code: id } });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to join room.";
      alert(message);
    }
  };

  return (
    <PartyScreen
      pill={model.pill}
      hero="home"
      showBack
      onBack={onBack}
      backLabel={model.backAccessibilityLabel}
    >
      {mode === "home" ? (
        <View>
          <RetroButton title={model.hostTitle} variant="primary" onPress={() => setMode("host")} />
          <Text className="text-black text-center text-xl font-black mb-4 mt-2 opacity-70">
            {model.divider}
          </Text>
          <RetroButton title={model.joinTitle} variant="secondary" onPress={() => setMode("join")} />
        </View>
      ) : (
        <View>
          <RetroInput
            placeholder="YOUR NAME"
            value={name}
            onChangeText={setName}
            maxLength={12}
          />
          {mode === "join" ? (
            <RetroInput
              className="tracking-[0.2em]"
              placeholder="ROOM CODE"
              value={roomCode}
              onChangeText={(text) => setRoomCode(text.replace(/[^0-9]/g, ""))}
              maxLength={4}
              keyboardType="number-pad"
            />
          ) : null}
          <RetroButton
            title={mode === "host" ? "HOST" : "JOIN"}
            variant="success"
            onPress={mode === "host" ? () => void handleHost() : () => void handleJoin()}
          />
          <RetroButton title="BACK" variant="danger" onPress={() => setMode("home")} />
        </View>
      )}
    </PartyScreen>
  );
}
