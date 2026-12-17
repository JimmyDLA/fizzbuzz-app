import { useRouter } from "expo-router";
import { useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import { useSelector } from "react-redux";
import { AgeGateModal } from "../components/AgeGateModal";
import { PartyScreen } from "../components/PartyScreen";
import { RetroButton } from "../components/RetroButton";
import { authSession } from "../store/authSession";
import { RootState } from "../store/store";
import {
  MODE_BUTTON_METRICS,
  modeSelectModel,
  singlePlayerDestination,
} from "../utils/modeSelect";

export default function ModeSelectScreen() {
  const router = useRouter();
  const session = useSyncExternalStore(
    authSession.subscribe,
    authSession.getSnapshot,
    authSession.getSnapshot,
  );
  const { gameMode, ageVerified, theme } = useSelector((state: RootState) => state.lobby);
  const showAgeGate = gameMode === null || (gameMode === "drinking" && !ageVerified);
  const model = modeSelectModel({
    gameMode,
    theme: theme === "dark" ? "dark" : "light",
    hasSession: session != null,
  });

  const openSinglePlayer = async () => {
    const current = session ?? (await authSession.hydrate());
    router.push(singlePlayerDestination(current != null) as never);
  };

  return (
    <>
      <PartyScreen pill={model.pill} hero="home">
        <View>
          {model.buttons.map((button, index) => (
            <View key={button.title}>
              {index === 1 ? (
                <Text className="text-black text-center text-xl font-black mb-4 mt-2 opacity-70">
                  {model.divider}
                </Text>
              ) : null}
              <RetroButton
                title={button.title}
                subtitle={button.subtitle}
                variant={button.fillClass === "bg-emerald-400" ? "primary" : "secondary"}
                labelColorClass="text-black"
                faceHeight={MODE_BUTTON_METRICS.faceHeight}
                titleFontSize={MODE_BUTTON_METRICS.titleSize}
                letterSpacing={1.9}
                accessibilityLabel={button.accessibilityLabel}
                onPress={
                  button.title === "SINGLE PLAYER"
                    ? () => {
                        void openSinglePlayer();
                      }
                    : () => router.push(button.route as never)
                }
              />
            </View>
          ))}
        </View>
      </PartyScreen>
      {showAgeGate ? <AgeGateModal /> : null}
    </>
  );
}
