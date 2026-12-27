import React, { useEffect, useRef } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { colyseusService } from "../store/colyseusService";
import { STAKE_YOUR_CLAIM } from "../utils/miniGameCatalog";
import { practiceModalBottomPadding } from "../utils/responsiveGameLayout";
import { BalloonInflateUI } from "./games/BalloonInflateUI";
import { CycloneUI } from "./games/CycloneUI";
import { HotPotatoUI } from "./games/HotPotatoUI";
import { LumberCutUI } from "./games/LumberCutUI";
import { MathProblemUI } from "./games/MathProblemUI";
import { PerfectionUI } from "./games/PerfectionUI";
import { ScrabbleUI } from "./games/ScrabbleUI";
import { ScreenPaintingUI } from "./games/ScreenPaintingUI";
import { SimonSaysUI } from "./games/SimonSaysUI";
import { StakeYourClaimUI } from "./games/StakeYourClaimUI";
import { TappingRaceUI } from "./games/TappingRaceUI";
import { TriviaUI } from "./games/TriviaUI";
import { GameProvider } from "./games/useGameData";

export function PracticeModal({
  category,
  onClose,
}: {
  category: string;
  onClose: () => void;
}) {
  const activeCategory = useRef(category).current;
  const practiceState = useSelector((state: any) => state.lobby.practiceState);
  const playerName = useSelector((state: any) => state.lobby.playerName);
  const clientMatchGeneration = useSelector(
    (state: any) => state.lobby.clientMatchGeneration,
  );
  const insets = useSafeAreaInsets();

  useEffect(() => {
    colyseusService.joinPractice(activeCategory, playerName);
    return () => {
      colyseusService.leavePractice();
    };
  }, []);

  const handleRestart = async () => {
    colyseusService.leavePractice();
    try {
      await colyseusService.joinPractice(activeCategory, playerName);
    } catch (e) {
      console.error("Failed to restart practice:", e);
    }
  };

  const renderMiniGame = () => {
    switch (activeCategory) {
      case "Tapping Race":
        return <TappingRaceUI />;
      case "Math Problem":
        return <MathProblemUI />;
      case "Hot Potato":
        return <HotPotatoUI />;
      case "Lumber Cut":
        return <LumberCutUI />;
      case "Trivia":
        return <TriviaUI />;
      case "Cyclone":
        return <CycloneUI />;
      case "Balloon Inflate":
        return <BalloonInflateUI />;
      case "Simon Says":
        return <SimonSaysUI key={clientMatchGeneration} />;
      case "Scrabble":
        return <ScrabbleUI />;
      case "Screen Painting":
        return <ScreenPaintingUI />;
      case "Perfection":
        return <PerfectionUI />;
      case STAKE_YOUR_CLAIM:
        return <StakeYourClaimUI />;
      default:
        return null;
    }
  };

  return (
    <View
      className="absolute inset-0 z-[10000] px-6"
      style={{
        backgroundColor: "rgb(0, 0, 0)",
        paddingTop: insets.top,
        paddingBottom: practiceModalBottomPadding(insets.bottom),
      }}
    >
      <View className="w-full flex-row justify-between items-center mb-6">
        <View>
          <Text className="text-white text-3xl font-black italic tracking-widest text-emerald-400">
            PRACTICE
          </Text>
          <Text className="text-white/60 font-bold uppercase">{activeCategory}</Text>
        </View>
        <View className="flex-row items-center gap-3">
          <TouchableOpacity
            onPress={handleRestart}
            className="bg-yellow-400 px-4 py-2 rounded-2xl border-4 border-yellow-600 shadow-lg items-center justify-center"
          >
            <Text className="text-black font-black text-xs uppercase tracking-wider">
              RESTART
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onClose}
            className="bg-red-500 w-12 h-12 rounded-full items-center justify-center border-4 border-red-700 shadow-xl"
          >
            <Text className="text-white font-black text-xl">X</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!practiceState ? (
        <View className="flex-1 justify-center items-center">
          <Text className="text-white font-bold animate-pulse text-lg uppercase tracking-widest opacity-50">
            Loading simulation...
          </Text>
        </View>
      ) : (
        <GameProvider isPractice={true}>
          <View className="flex-1 w-full relative">
            {practiceState.phase === "countdown" && (
              <View className="flex-1 justify-center items-center">
                <Text className="text-white font-black text-9xl">
                  {practiceState.timer}
                </Text>
              </View>
            )}
            {practiceState.phase === "playing" && (
              <View className="flex-1 w-full pt-16">{renderMiniGame()}</View>
            )}
            {practiceState.phase === "resolution" && (
              <View className="flex-1 justify-center items-center pb-20">
                <Text
                  className="text-white font-black text-6xl text-center mb-8 uppercase tracking-widest shadow-lg"
                  style={{
                    textShadowColor: "rgba(0,0,0,0.5)",
                    textShadowOffset: { width: 3, height: 3 },
                    textShadowRadius: 2,
                  }}
                >
                  FINISHED!
                </Text>
                <TouchableOpacity
                  onPress={onClose}
                  className="bg-emerald-500 px-8 py-5 rounded-[32px] border-8 border-emerald-700 shadow-2xl"
                >
                  <Text className="text-white font-black text-2xl uppercase tracking-wider">
                    BACK TO LOBBY
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </GameProvider>
      )}
    </View>
  );
}
