import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { PracticeModal } from "../../components/PracticeModal";
import { RetroButton } from "../../components/RetroButton";
import { HubBackdrop } from "../../components/online-hub/HubBackdrop";
import { useOnlineHub } from "../../hooks/useOnlineHub";
import { setPlayerName } from "../../store/lobbySlice";
import { RootState } from "../../store/store";
import { fallbackDisplayName } from "../../utils/friends";
import { MINI_GAME_CATEGORIES } from "../../utils/miniGameCatalog";
import { SINGLE_HOME_ROUTE } from "../../utils/matchmaking";
import {
  PRACTICE_LIST_CONTENT_STYLE,
  PRACTICE_LIST_FACE_HEIGHT,
  PRACTICE_LIST_FONT_SIZE,
  PRACTICE_LIST_FOOTER_STYLE,
  PRACTICE_LIST_ITEM_GAP,
} from "../../utils/practiceListLayout";

/** Solo practice picker used from the matchmaking long-wait state. */
export default function SinglePracticeScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const hub = useOnlineHub();
  const playerName = useSelector((state: RootState) => state.lobby.playerName);
  const [category, setCategory] = useState<string | null>(null);

  useEffect(() => {
    if (playerName) return;
    const next = hub.profile?.display_name ?? fallbackDisplayName(hub.session?.user.email);
    if (next) dispatch(setPlayerName(next));
  }, [dispatch, hub.profile?.display_name, hub.session?.user.email, playerName]);

  if (category) {
    return <PracticeModal category={category} onClose={() => setCategory(null)} />;
  }

  return (
    <HubBackdrop>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }} edges={["top", "bottom"]}>
        <Text
          className="text-black text-center font-black uppercase"
          style={{
            fontSize: 24,
            marginTop: 12,
            textShadowColor: "#facc15",
            textShadowOffset: { width: 2, height: 2 },
            textShadowRadius: 0,
          }}
        >
          PRACTICE
        </Text>
        <Text className="text-black font-semibold text-center" style={{ fontSize: 14, marginTop: 8, marginBottom: 12 }}>
          Try a mini-game solo while you wait for a match.
        </Text>
        <ScrollView
          testID="practice-game-list"
          style={{ flex: 1 }}
          contentContainerStyle={PRACTICE_LIST_CONTENT_STYLE}
          showsVerticalScrollIndicator={false}
        >
          {MINI_GAME_CATEGORIES.map((name) => (
            <View key={name} style={{ marginBottom: PRACTICE_LIST_ITEM_GAP }}>
              <RetroButton
                title={name.toUpperCase()}
                variant="secondary"
                size="sm"
                faceHeight={PRACTICE_LIST_FACE_HEIGHT}
                titleFontSize={PRACTICE_LIST_FONT_SIZE}
                labelColorClass="text-black"
                onPress={() => setCategory(name)}
              />
            </View>
          ))}
        </ScrollView>
        <View testID="practice-home-footer" style={PRACTICE_LIST_FOOTER_STYLE}>
          <RetroButton
            title="HOME"
            variant="neutral"
            size="md"
            faceHeight={56}
            labelColorClass="text-black"
            onPress={() => router.replace(SINGLE_HOME_ROUTE as never)}
          />
        </View>
      </SafeAreaView>
    </HubBackdrop>
  );
}
