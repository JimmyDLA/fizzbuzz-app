import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { PracticeModal } from "../../components/PracticeModal";
import { RetroButton } from "../../components/RetroButton";
import { RetroIconButton } from "../../components/RetroIconButton";
import { HubBackdrop } from "../../components/online-hub/HubBackdrop";
import { useHubTheme } from "../../hooks/useHubTheme";
import { useOnlineHub } from "../../hooks/useOnlineHub";
import { useScreenBack } from "../../hooks/useScreenBack";
import { setPlayerName } from "../../store/lobbySlice";
import { RootState } from "../../store/store";
import { fallbackDisplayName } from "../../utils/friends";
import { MINI_GAME_CATEGORIES } from "../../utils/miniGameCatalog";
import { MODE_SELECT_ROUTE } from "../../utils/modeSelect";
import {
  PRACTICE_HEADER_BUTTON_SIZE,
  PRACTICE_LIST_CONTENT_STYLE,
  PRACTICE_LIST_FACE_HEIGHT,
  PRACTICE_LIST_FONT_SIZE,
  PRACTICE_LIST_ITEM_GAP,
} from "../../utils/practiceListLayout";

/** Solo practice picker used from the matchmaking long-wait state. */
export default function SinglePracticeScreen() {
  const onBack = useScreenBack(MODE_SELECT_ROUTE);
  const dispatch = useDispatch();
  const hub = useOnlineHub();
  const playerName = useSelector((state: RootState) => state.lobby.playerName);
  const hubTheme = useHubTheme();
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
        <View
          testID="practice-header"
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginTop: 12,
            minHeight: PRACTICE_HEADER_BUTTON_SIZE + 3,
          }}
        >
          <View testID="practice-back-button">
            <RetroIconButton icon="chevron-back" accessibilityLabel="Back" onPress={onBack} />
          </View>
          <Text
            className={`${hubTheme.chrome.wordmarkClass} text-center font-black uppercase`}
            style={{
              flex: 1,
              fontSize: 24,
              textShadowColor: hubTheme.chrome.wordmarkShadow,
              textShadowOffset: { width: 2, height: 2 },
              textShadowRadius: 0,
            }}
          >
            PRACTICE
          </Text>
          <View
            testID="practice-header-spacer"
            style={{ width: PRACTICE_HEADER_BUTTON_SIZE, height: PRACTICE_HEADER_BUTTON_SIZE }}
          />
        </View>
        <Text className={`${hubTheme.inkClass} font-semibold text-center`} style={{ fontSize: 14, marginTop: 8, marginBottom: 12 }}>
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
      </SafeAreaView>
    </HubBackdrop>
  );
}
