import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { BettingRoundBanner, BettingRoundMark } from "../components/BettingRound";
import { CardAnnouncementPopup } from "../components/CardAnnouncementPopup";
import { CardAwardPopup } from "../components/CardAwardPopup";
import { CardDock } from "../components/CardDock";
import { LobbyErrorBanner } from "../components/LobbyErrorBanner";
import { PracticeModal } from "../components/PracticeModal";
import { RetroButton } from "../components/RetroButton";
import { RetroPlayerCard } from "../components/RetroPlayerCard";
import { RoundBadge } from "../components/RoundBadge";
import { SettingsDropdown } from "../components/SettingsDropdown";
import {
  FINAL_SPECIALTY_CARDS,
  SpecialtyCard,
  SpecialtyCardModal,
} from "../components/SpecialtyCardModal";
import { StakeYourClaimUI } from "../components/games/StakeYourClaimUI";
import { useMatchRoute } from "../hooks/useMatchRoute";
import { useOnlineNameMask } from "../hooks/useOnlineNameMask";
import { colyseusService } from "../store/colyseusService";
import { clearLobbyError } from "../store/lobbySlice";
import {
  selectDisplayedGameType,
  selectRoundIsBetting,
} from "../store/selectors";
import { RootState } from "../store/store";
import { displayedBetNet, displayMode } from "../utils/betting";
import { findLocalPlayer } from "../utils/localPlayer";
import { matchExitRoute } from "../utils/matchmaking";
import { wheelActionSlot } from "../utils/matchRoute";
import {
  chartCoinCelebration,
  chartCoinDropAction,
  chartRoundCoinCount,
} from "../utils/chartCoins";
import {
  DEV_FORCE_BETTING,
  subscribeDevCommandNotice,
  type DevCommandNotice,
} from "../utils/devMenu";
import { isExpoGo } from "../utils/environment";
import { STAKE_YOUR_CLAIM, wheelCategories } from "../utils/miniGameCatalog";
import {
  playButtonClickSound,
  playSpinSound,
  stopSpinSound,
} from "../utils/sound";

const TYPES = ["1v1", "2v2", "BR"];
const CATS = wheelCategories(isExpoGo);

const DEV_SPECIALTY_CARDS = [
  { id: "TURBO", name: "TURBO", color: "bg-cyan-400" },
  { id: "SHIELD", name: "SHIELD", color: "bg-pink-400" },
  { id: "DOUBLE POINTS", name: "DOUBLE POINTS", color: "bg-amber-400" },
  { id: "RESPIN", name: "RESPIN", color: "bg-emerald-400" },
  { id: "WILD CARD", name: "WILD CARD", color: "bg-purple-500" },
];

export default function ChartScreen() {
  const dispatch = useDispatch();
  const { height: windowHeight } = useWindowDimensions();
  const {
    roomId,
    playerName,
    sessionId,
    matchKind,
    players: reduxPlayers,
    gamePhase,
    timer,
    currentGameType,
    currentCategory,
    selectedPlayers,
    theme,
    lastWinners,
    spinCount,
    cardAnnouncement,
    bettingRound,
    bettingPayout,
    scorePopBlocked,
    chartCoinNets,
    roundCount,
    totalRounds,
    readyCount,
    connectedCount,
    lobbyError,
    wheelHold,
    clientMatchGeneration,
  } = useSelector((state: RootState) => state.lobby);
  const modeLabel = useSelector(selectDisplayedGameType);
  const bettingOnScreen = useSelector(selectRoundIsBetting);

  const players: any[] = useMemo(
    () => (reduxPlayers.length > 0 ? reduxPlayers : []),
    [reduxPlayers],
  );
  const selectedPlayersList: any[] = useMemo(
    () => selectedPlayers || [],
    [selectedPlayers],
  );

  const myPlayer = findLocalPlayer(players, sessionId, playerName);
  const onlineMatch = matchKind === "online";
  const { visibleName } = useOnlineNameMask();
  const isReady = myPlayer?.isReady || false;
  const amISelected = selectedPlayersList.includes(myPlayer?.id) || false;
  const spectatingClaim =
    gamePhase === "playing" && !amISelected && currentCategory === STAKE_YOUR_CLAIM;
  const connectedPlayers = players.filter((p: any) => p.isConnected !== false);
  const displayReadyCount =
    typeof readyCount === "number"
      ? readyCount
      : connectedPlayers.filter((p: any) => p.isReady).length;
  const displayConnectedCount =
    typeof connectedCount === "number"
      ? connectedCount
      : connectedPlayers.length;

  const [displayedType, setDisplayedType] = useState("?");
  const [displayedCategory, setDisplayedCategory] = useState("?");
  const [displayedPlayers, setDisplayedPlayers] = useState<string[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [showWheelModal, setShowWheelModal] = useState(false);
  const [showPracticeModal, setShowPracticeModal] = useState(false);
  const [showSpecialtyModal, setShowSpecialtyModal] = useState(false);
  const [drawnSpecialtyCard, setDrawnSpecialtyCard] =
    useState<SpecialtyCard | null>(null);

  const drawRandomSpecialtyCard = () => {
    playButtonClickSound();
    const randomIndex = Math.floor(
      Math.random() * FINAL_SPECIALTY_CARDS.length,
    );
    setDrawnSpecialtyCard(FINAL_SPECIALTY_CARDS[randomIndex]);
    setShowSpecialtyModal(true);
  };
  const hasSpunRef = useRef(false);
  const lastSpinCountRef = useRef(0);
  const isLeavingRef = useRef(false);
  const practiceOpenedAtRef = useRef<number>(0);
  const [animationKey, setAnimationKey] = useState(0);
  const celebratedWinnersRef = useRef<string>("");
  const dropTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const celebration = chartCoinCelebration({
      phase: gamePhase,
      bettingOnScreen,
      scorePopBlocked,
      chartCoinNets,
      lastWinners: lastWinners ?? [],
      celebratedKey: celebratedWinnersRef.current,
    });
    const action = chartCoinDropAction(
      gamePhase,
      celebration.shouldPlay,
      dropTimerRef.current != null,
    );

    if (action === "reset") {
      celebratedWinnersRef.current = "";
      if (dropTimerRef.current != null) {
        clearTimeout(dropTimerRef.current);
        dropTimerRef.current = null;
      }
      setAnimationKey(0);
      return;
    }

    // Remember a new drop even when its timer is already running, so the
    // same visit cannot start a second one after this timer lands.
    if (celebration.shouldPlay) {
      celebratedWinnersRef.current = celebration.celebratedKey;
    }
    // A betting-state patch, or any other repeat of this visit, must not
    // cancel the drop that is already waiting to start.
    if (action === "keep") return;

    dropTimerRef.current = setTimeout(() => {
      dropTimerRef.current = null;
      setAnimationKey((prev) => prev + 1);
    }, 350);
  }, [gamePhase, bettingOnScreen, scorePopBlocked, chartCoinNets, lastWinners]);

  useEffect(() => {
    return () => {
      if (dropTimerRef.current != null) {
        clearTimeout(dropTimerRef.current);
        dropTimerRef.current = null;
      }
    };
  }, []);

  // Dev Modal State
  const [showDevModal, setShowDevModal] = useState(false);
  const [devType, setDevType] = useState(TYPES[0]);
  const [devCategory, setDevCategory] = useState(CATS[0]);
  const [devPlayers, setDevPlayers] = useState<string[]>([]);
  const [devAwardTargetPlayer, setDevAwardTargetPlayer] = useState<string>("");
  const [devNotice, setDevNotice] = useState<DevCommandNotice | null>(null);

  useEffect(() => {
    if (!__DEV__) return;
    return subscribeDevCommandNotice(setDevNotice);
  }, []);

  const currentGameTypeRef = useRef(currentGameType);
  const currentCategoryRef = useRef(currentCategory);
  const selectedPlayersListRef = useRef(selectedPlayersList);
  const playersRef = useRef(players);
  const bettingOnScreenRef = useRef(bettingOnScreen);

  useEffect(() => {
    currentGameTypeRef.current = currentGameType;
    currentCategoryRef.current = currentCategory;
    selectedPlayersListRef.current = selectedPlayersList;
    playersRef.current = players;
    bettingOnScreenRef.current = bettingOnScreen;
  }, [
    currentGameType,
    currentCategory,
    selectedPlayersList,
    players,
    bettingOnScreen,
  ]);

  useEffect(() => {
    let interval: any;
    let timeout: any;

    const isNewSpin =
      (gamePhase === "wheel" && !hasSpunRef.current) ||
      (gamePhase === "wheel" && spinCount > lastSpinCountRef.current);

    if (isNewSpin) {
      hasSpunRef.current = true;
      lastSpinCountRef.current = spinCount;
      setIsSpinning(true);
      setShowWheelModal(true);
      playSpinSound();

      // A betting round stays Battle Royale. The wheel still shuffles the category.
      const bettingSpin = bettingOnScreenRef.current;
      let requiredCount = playersRef.current.length;
      if (!bettingSpin) {
        requiredCount = 2;
        const type = currentGameTypeRef.current;
        if (type === "1v1") requiredCount = 2;
        if (type === "2v2") requiredCount = 4;
        if (type === "BR") requiredCount = playersRef.current.length;
      }

      interval = setInterval(() => {
        if (!bettingOnScreenRef.current) {
          setDisplayedType(TYPES[Math.floor(Math.random() * TYPES.length)]);
        }
        setDisplayedCategory(CATS[Math.floor(Math.random() * CATS.length)]);

        const randomP = [...playersRef.current]
          .sort(() => 0.5 - Math.random())
          .slice(0, requiredCount)
          .map((p) => p.id);
        setDisplayedPlayers(randomP);
      }, 100);

      timeout = setTimeout(() => {
        clearInterval(interval);
        setDisplayedType(
          bettingOnScreenRef.current ? "BR" : currentGameTypeRef.current || "?",
        );
        setDisplayedCategory(currentCategoryRef.current || "?");
        setDisplayedPlayers(selectedPlayersListRef.current);
        setIsSpinning(false);
        stopSpinSound();
      }, 2000);
    } else if (gamePhase !== "wheel") {
      setShowWheelModal(false);
      hasSpunRef.current = false;
      setIsSpinning(false);
      stopSpinSound();
    }

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
      if (gamePhase !== "wheel") {
        stopSpinSound();
      }
    };
  }, [gamePhase, spinCount]);

  useMatchRoute(gamePhase, amISelected);

  // Guardrail: Exit practice mode immediately when a NEW RESPIN or WILD CARD is played
  useEffect(() => {
    if (
      showPracticeModal &&
      cardAnnouncement &&
      (cardAnnouncement.timestamp || 0) > practiceOpenedAtRef.current &&
      (cardAnnouncement.cardId === "RESPIN" ||
        cardAnnouncement.cardId === "WILD CARD")
    ) {
      setShowPracticeModal(false);
    }
  }, [cardAnnouncement, showPracticeModal]);

  // Guardrail: Exit practice mode if wheel starts spinning or lobby transitions to match phase
  useEffect(() => {
    if (
      showPracticeModal &&
      (isSpinning || gamePhase === "countdown" || gamePhase === "playing")
    ) {
      setShowPracticeModal(false);
    }
  }, [isSpinning, gamePhase, showPracticeModal]);

  const handleReadyToggle = () => {
    if (wheelHold) return;
    colyseusService.sendReady(!isReady);
  };

  const handleLeaveGame = () => {
    Alert.alert(
      "Leave Game",
      "Are you sure you want to end the session? You will return to the home screen.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Exit",
          style: "destructive",
          onPress: () => {
            isLeavingRef.current = true;
            colyseusService.disconnect();
            router.replace(matchExitRoute(matchKind) as any);
          },
        },
      ],
    );
  };

  const openDevModal = () => {
    const initialType = TYPES[0];
    setDevType(initialType);
    setDevCategory(CATS[0]);
    // Pre-select players so host does not have to manually click each player every time
    const defaultPlayers = players.map((p: any) => p.id).slice(0, 2);
    setDevPlayers(defaultPlayers);
    setDevAwardTargetPlayer(myPlayer?.id || players[0]?.id || "");
    setDevNotice(null);
    setShowDevModal(true);
  };

  const handleDevAwardCard = (cardId: string) => {
    const targetId = devAwardTargetPlayer || myPlayer?.id || players[0]?.id;
    if (!targetId) {
      setDevNotice({
        command: "dev_award_card",
        ok: false,
        message: "Pick a player before awarding a card.",
      });
      return;
    }
    playButtonClickSound();
    colyseusService.sendDevAwardCard(targetId, cardId);
  };

  const toggleDevPlayer = (id: string) => {
    if (devPlayers.includes(id)) {
      setDevPlayers(devPlayers.filter((p) => p !== id));
    } else {
      setDevPlayers([...devPlayers, id]);
    }
  };

  const handleDevCategoryChange = (c: string) => {
    setDevCategory(c);
    // Enforce 1v1 for RPS
    if (c === "Rock Paper Scissors") {
      setDevType("1v1");
      setDevPlayers(players.map((p: any) => p.id).slice(0, 2));
    }
    // Enforce no 2v2 for Hot Potato
    if (c === "Hot Potato" && devType === "2v2") {
      setDevType("1v1");
      setDevPlayers(players.map((p: any) => p.id).slice(0, 2));
    }
    if (c === "Screen Painting" && devType === "2v2") {
      setDevType("BR");
      setDevPlayers(players.map((p: any) => p.id));
    }
  };

  const handleDevTypeChange = (t: string) => {
    if (devCategory === "Rock Paper Scissors" && t !== "1v1") {
      return; // RPS is strictly 1v1
    }
    if (devCategory === "Screen Painting" && t === "2v2") {
      return; // Screen Painting is 1v1 or BR
    }
    if (devCategory === "Hot Potato" && t === "2v2") {
      return; // Hot Potato doesn't do 2v2
    }
    setDevType(t);
    if (t === "BR") {
      setDevPlayers(players.map((p: any) => p.id));
    } else if (t === "2v2") {
      setDevPlayers(players.map((p: any) => p.id).slice(0, 4));
    } else if (t === "1v1") {
      setDevPlayers(players.map((p: any) => p.id).slice(0, 2));
    }
  };

  const handleDevStart = () => {
    let finalPlayers = [...devPlayers];
    if (finalPlayers.length === 0) {
      if (devType === "BR") {
        finalPlayers = players.map((p: any) => p.id);
      } else if (devType === "2v2") {
        finalPlayers = players.map((p: any) => p.id).slice(0, 4);
      } else {
        finalPlayers = players.map((p: any) => p.id).slice(0, 2);
      }
    }

    const isValid =
      players.length <= 1
        ? finalPlayers.length >= 1
        : devType === "1v1"
          ? finalPlayers.length === 2
          : devType === "2v2"
            ? finalPlayers.length === 4
            : finalPlayers.length >= 2;

    if (!isValid) {
      Alert.alert(
        "Invalid Selection",
        `Expected ${devType === "1v1" ? 2 : devType === "2v2" ? 4 : "2+"} players for this mode!`,
      );
      return;
    }
    colyseusService.sendDevStart(devType, devCategory, finalPlayers);
    setShowDevModal(false);
  };

  const handleDevForceBetting = () => {
    colyseusService.sendDevForceBetting();
  };

  const memphisShapes = [
    {
      type: "circle",
      color: "bg-yellow-400",
      size: 24,
      top: "8%",
      left: "10%",
    },
    { type: "circle", color: "bg-pink-400", size: 16, top: "75%", left: "80%" },
    {
      type: "square",
      color: "bg-cyan-400",
      size: 20,
      top: "25%",
      left: "85%",
      rotate: "45deg",
    },
    {
      type: "square",
      color: "bg-yellow-400",
      size: 18,
      top: "82%",
      left: "15%",
      rotate: "15deg",
    },
    {
      type: "triangle",
      color: "bg-pink-500",
      size: 24,
      top: "48%",
      left: "8%",
    },
    { type: "dots", color: "text-black", top: "15%", left: "65%" },
    { type: "dots", color: "text-black", top: "65%", left: "12%" },
  ];

  const isDark = theme === "dark";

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

  const wheelSlot = wheelActionSlot(isSpinning, amISelected);

  return (
    <View
      style={StyleSheet.absoluteFillObject}
      className={`${isDark ? "bg-zinc-950" : "bg-amber-50"} justify-center pt-16`}
    >
      {renderBackgroundDebris()}

      <View className="flex-row items-center justify-between mb-8 w-full px-6">
        <TouchableOpacity
          onPress={handleLeaveGame}
          style={{ width: 48, height: 48, position: "relative" }}
        >
          <View
            style={[
              StyleSheet.absoluteFillObject,
              { borderRadius: 12, top: 3, left: 3 },
            ]}
            className={isDark ? "bg-white" : "bg-black"}
          />
          <View
            style={[
              StyleSheet.absoluteFillObject,
              {
                borderRadius: 12,
                borderWidth: 3,
                borderColor: isDark ? "#ffffff" : "#000000",
                alignItems: "center",
                justifyContent: "center",
              },
            ]}
            className="bg-pink-400"
          >
            <Text className="text-black font-black text-xl">X</Text>
          </View>
        </TouchableOpacity>

        <View className="flex-1 items-center">
          <Text
            className={`text-black text-4xl font-black tracking-widest uppercase ${isDark ? "text-white" : "text-black"}`}
            style={{
              textShadowColor: isDark ? "#06b6d4" : "#facc15",
              textShadowOffset: { width: 3, height: 3 },
              textShadowRadius: 0,
            }}
          >
            Game Chart
          </Text>
          <View
            className={`px-3 py-0.5 rounded-lg border-2 ${isDark ? "border-white bg-zinc-800" : "border-black bg-black"} mt-1`}
          >
            <Text
              className={`font-black text-xs tracking-widest ${isDark ? "text-yellow-300" : "text-yellow-400"}`}
            >
              {onlineMatch ? "ONLINE MATCH" : `ROOM: ${roomId}`}
            </Text>
          </View>
          {!showWheelModal && (
            <View className="flex-row flex-wrap items-center justify-center gap-2 mt-2">
              <RoundBadge
                phase={gamePhase}
                roundCount={roundCount}
                totalRounds={totalRounds}
                isDark={isDark}
              />
            </View>
          )}
        </View>

        {/* Settings Dropdown Button */}
        <SettingsDropdown />
      </View>

      <ScrollView
        className="mb-6 px-6 pt-3"
        style={spectatingClaim ? { maxHeight: 168, flexGrow: 0 } : { flex: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <BettingRoundBanner />
        {(() => {
          const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
          let currentRank = 1;

          return sortedPlayers.map((p: any, index: number) => {
            if (index > 0 && p.score < sortedPlayers[index - 1].score) {
              currentRank++;
            }
            const isWinner = (lastWinners as any[])?.includes(p.id);
            const coinCount = chartRoundCoinCount(
              { playerId: p.id, isWinner: !!isWinner },
              { bettingOnScreen, scorePopBlocked, chartCoinNets },
            );
            return (
              <RetroPlayerCard
                key={p.id}
                name={visibleName(p)}
                isMe={p.id === myPlayer?.id}
                isHost={onlineMatch ? false : p.isHost}
                rank={currentRank}
                score={p.score}
                isReady={gamePhase === "chart" ? !!p.isReady : undefined}
                isConnected={p.isConnected !== false}
                isWinner={coinCount > 0}
                pointGain={coinCount}
                triggerAnimationKey={coinCount > 0 ? animationKey : 0}
                betNet={displayedBetNet(p, {
                  isBettingRound: bettingOnScreen,
                  phase: gamePhase,
                  bettingRound,
                  bettingPayout,
                })}
              />
            );
          });
        })()}
      </ScrollView>

      {wheelHold && gamePhase !== "chart" && !showWheelModal && (
        <View className="px-6 pb-2">
          <WheelHoldNotice cardId={wheelHold.cardId} isDark={isDark} />
        </View>
      )}

      {gamePhase === "chart" && (
        <View key="chart-ready" className="pb-10 pt-4 w-full px-6">
          {wheelHold && (
            <WheelHoldNotice cardId={wheelHold.cardId} isDark={isDark} />
          )}
          <View className="items-center mb-3">
            <View
              className={`px-4 py-1 rounded-lg border-2 ${isDark ? "border-white bg-zinc-800" : "border-black bg-black"}`}
            >
              <Text
                className={`font-black text-sm tracking-widest ${isDark ? "text-yellow-300" : "text-yellow-400"}`}
              >
                {displayReadyCount}/{displayConnectedCount} READY
              </Text>
            </View>
          </View>
          {lobbyError && (
            <LobbyErrorBanner
              message={lobbyError.message}
              onDismiss={() => dispatch(clearLobbyError())}
            />
          )}
          <RetroButton
            title={!wheelHold && isReady ? "CANCEL READY" : "READY TO SPIN"}
            variant={!wheelHold && isReady ? "secondary" : "success"}
            disabled={!!wheelHold}
            onPress={handleReadyToggle}
            style={wheelHold ? { opacity: 0.45 } : undefined}
          />
          {__DEV__ && !onlineMatch && myPlayer?.isHost && devNotice && !showDevModal && (
            <DevCommandBanner notice={devNotice} />
          )}
          {__DEV__ && !onlineMatch && myPlayer?.isHost && (
            <TouchableOpacity
              onPress={openDevModal}
              style={{
                height: 48,
                position: "relative",
                width: "50%",
                alignSelf: "center",
                marginTop: 8,
              }}
            >
              <View
                style={[
                  StyleSheet.absoluteFillObject,
                  { borderRadius: 16, top: 3, left: 3 },
                ]}
                className="bg-black"
              />
              <View
                style={[
                  StyleSheet.absoluteFillObject,
                  {
                    borderRadius: 16,
                    borderWidth: 3,
                    borderColor: "#000000",
                    alignItems: "center",
                    justifyContent: "center",
                  },
                ]}
                className="bg-white"
              >
                <Text className="text-black font-black text-sm tracking-wider">
                  DEV MODE
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </View>
      )}

      {spectatingClaim && (
        <View
          key="stake-spectator"
          className="w-full px-3 pb-6"
          style={{ flex: 1, minHeight: Math.max(260, Math.round(windowHeight * 0.42)) }}
        >
          <StakeYourClaimUI />
        </View>
      )}

      {gamePhase !== "chart" && !amISelected && !spectatingClaim && (
        <View key="sit-out-banner" className="pb-10 pt-4 w-full px-6">
          <View className="relative w-full mb-4">
            <View
              style={[
                StyleSheet.absoluteFillObject,
                { borderRadius: 24, top: 4, left: 4 },
              ]}
              className={isDark ? "bg-white" : "bg-black"}
            />
            <View
              style={{
                borderRadius: 24,
                borderWidth: 4,
                borderColor: isDark ? "#ffffff" : "#000000",
                padding: 20,
                alignItems: "center",
              }}
              className={isDark ? "bg-zinc-800" : "bg-yellow-300"}
            >
              <Text
                className={`text-xs font-black uppercase tracking-widest mb-1 ${isDark ? "text-yellow-400" : "text-black/60"}`}
              >
                {modeLabel} MATCH IN PROGRESS
              </Text>
              <Text
                className={`text-2xl font-black uppercase text-center tracking-wider ${isDark ? "text-white" : "text-black"}`}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {currentCategory}
              </Text>
              <Text
                className={`text-xs font-bold uppercase tracking-wide text-center mt-2 ${isDark ? "text-zinc-400" : "text-black/70"}`}
              >
                WAITING IN CHART LOBBY...
              </Text>
            </View>
          </View>
        </View>
      )}

      {showWheelModal && (
        <View
          style={StyleSheet.absoluteFillObject}
          className={`${isDark ? "bg-zinc-950/95" : "bg-amber-50/95"} justify-center items-center px-6 z-[9999] pt-12`}
        >
          {renderBackgroundDebris()}
          <View className="w-full max-w-sm relative">
            {/* Card Shadow */}
            <View
              style={[
                StyleSheet.absoluteFillObject,
                { borderRadius: 28, top: 8, left: 8 },
              ]}
              className={isDark ? "bg-white" : "bg-black"}
            />

            {/* Card Body */}
            <ScrollView
              style={{
                borderRadius: 28,
                borderWidth: 5,
                borderColor: isDark ? "#ffffff" : "#000000",
                maxHeight: windowHeight - 96,
                backgroundColor: isDark ? "#31102f" : "#fee2e2",
              }}
              className="bg-pink-400"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                padding: 24,
                alignItems: "center",
                width: "100%",
              }}
            >
              <View className="flex-row flex-wrap items-center justify-center gap-2 mb-4">
                <RoundBadge
                  phase={gamePhase}
                  roundCount={roundCount}
                  totalRounds={totalRounds}
                  isDark={isDark}
                />
                <BettingRoundMark />
              </View>
              <View
                style={{ borderColor: isDark ? "#ffffff" : "#000000" }}
                className={`bg-yellow-400 border-4 py-2 px-6 rounded-2xl rotate-[-2deg] mb-6 ${bettingOnScreen ? "w-full" : ""} ${isDark ? "shadow-[4px_4px_0px_0px_#fff]" : "shadow-[4px_4px_0px_0px_#000]"}`}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.45}
                  className="text-black text-4xl font-black uppercase text-center tracking-wider"
                >
                  {bettingOnScreen
                    ? modeLabel
                    : displayMode(displayedType, false)}
                </Text>
              </View>

              <View className="flex-row flex-wrap justify-center items-center mb-6 gap-3 min-h-[110px]">
                {(() => {
                  const selectedPs = players.filter((p: any) =>
                    displayedPlayers.includes(p.id),
                  );

                  if (
                    !bettingOnScreen &&
                    displayedType === "2v2" &&
                    selectedPs.length === 4
                  ) {
                    return (
                      <View key="wheel-teams" className="items-center justify-center shadow-none">
                        <View
                          style={{
                            borderColor: isDark ? "#ffffff" : "#000000",
                          }}
                          className={`bg-cyan-300 px-5 py-2.5 rounded-xl border-3 ${isDark ? "shadow-[3px_3px_0px_0px_#fff]" : "shadow-[3px_3px_0px_0px_#000]"}`}
                        >
                          <Text className="text-black font-black text-lg">
                            {visibleName(selectedPs[0])} & {visibleName(selectedPs[1])}
                          </Text>
                        </View>
                        <Text
                          className={`font-black text-2xl my-2 italic ${isDark ? "text-white" : "text-black"}`}
                          style={{
                            textShadowColor: isDark ? "#ec4899" : "#facc15",
                            textShadowOffset: { width: 2, height: 2 },
                            textShadowRadius: 0,
                          }}
                        >
                          VS
                        </Text>
                        <View
                          style={{
                            borderColor: isDark ? "#ffffff" : "#000000",
                          }}
                          className={`bg-yellow-300 px-5 py-2.5 rounded-xl border-3 ${isDark ? "shadow-[3px_3px_0px_0px_#fff]" : "shadow-[3px_3px_0px_0px_#000]"}`}
                        >
                          <Text className="text-black font-black text-lg">
                            {visibleName(selectedPs[2])} & {visibleName(selectedPs[3])}
                          </Text>
                        </View>
                      </View>
                    );
                  }

                  return selectedPs.map((p: any) => (
                    <View
                      key={p.id}
                      style={{ borderColor: isDark ? "#ffffff" : "#000000" }}
                      className={`px-4 py-2 rounded-xl border-3 ${isDark ? "bg-zinc-800 shadow-[2px_2px_0px_0px_#fff]" : "bg-white shadow-[2px_2px_0px_0px_#000]"}`}
                    >
                      <Text
                        className={`font-black text-lg ${isDark ? "text-white" : "text-black"}`}
                      >
                        {visibleName(p)}
                      </Text>
                    </View>
                  ));
                })()}
              </View>

              <View
                style={{ borderColor: isDark ? "#ffffff" : "#000000" }}
                className={`p-5 rounded-2xl border-4 w-full items-center justify-center mb-8 min-h-[120px] bg-indigo-400 ${isDark ? "shadow-[4px_4px_0px_0px_#fff]" : "shadow-[4px_4px_0px_0px_#000]"}`}
              >
                <Text className="text-black/60 text-xs font-black uppercase tracking-widest mb-1">
                  CATEGORY
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.4}
                  className="text-white font-black uppercase text-center w-full text-3xl"
                  style={{
                    textShadowColor: "#000000",
                    textShadowOffset: { width: 2, height: 2 },
                    textShadowRadius: 0,
                  }}
                >
                  {displayedCategory}
                </Text>
              </View>

              {wheelHold && (
                <WheelHoldNotice
                  key="wheel-hold"
                  cardId={wheelHold.cardId}
                  isDark={isDark}
                />
              )}
              <View
                key="wheel-actions"
                className="justify-center items-center w-full"
                style={{ minHeight: 112 }}
              >
                {/* Spinning uses a shadow utility, so it cannot reuse the ready row. */}
                {wheelSlot === "spinning" ? (
                  <View
                    key="spinning"
                    style={{ borderColor: isDark ? "#ffffff" : "#000000" }}
                    className={`w-full bg-white border-3 py-3 rounded-2xl ${isDark ? "shadow-[3px_3px_0px_0px_#fff]" : "shadow-[3px_3px_0px_0px_#000]"} items-center justify-center`}
                  >
                    <Text className="text-black font-black text-center text-lg uppercase tracking-wider">
                      Spinning Wheel...
                    </Text>
                  </View>
                ) : wheelSlot === "ready" ? (
                  <View key="ready" className="flex-row gap-4 items-center justify-center w-full shadow-none">
                    <RetroButton
                      title="Try It"
                      variant="success"
                      size="md"
                      onPress={() => {
                        practiceOpenedAtRef.current = Date.now();
                        setShowPracticeModal(true);
                      }}
                      style={{ flex: 1 }}
                    />
                    <RetroButton
                      title={!wheelHold && isReady ? "READY!" : "READY UP!"}
                      variant={!wheelHold && isReady ? "primary" : "secondary"}
                      disabled={!!wheelHold}
                      onPress={handleReadyToggle}
                      style={{ flex: 2, opacity: wheelHold ? 0.45 : 1 }}
                    />
                  </View>
                ) : (
                  <RetroButton
                    key="dismiss"
                    title="DISMISS"
                    variant="danger"
                    onPress={() => setShowWheelModal(false)}
                    style={{ width: "100%" }}
                  />
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      )}

      {showDevModal && (
        <View
          style={[
            StyleSheet.absoluteFillObject,
            {
              backgroundColor: "rgba(0,0,0,0.95)",
              zIndex: 99999,
              paddingTop: 50,
              paddingHorizontal: 24,
              height: "120%",
              paddingBottom: 50,
            },
          ]}
        >
          <View className="flex-1 w-full max-w-sm mx-auto">
            <Text
              className="text-yellow-400 text-3xl font-black mb-6 text-center uppercase tracking-widest"
              style={{
                textShadowColor: "#000",
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 0,
              }}
            >
              DEV OVERRIDE
            </Text>
            <ScrollView
              className="w-full flex-1 mb-24"
              // showsVerticalScrollIndicator={true}
            >
              <Text className="text-white font-black opacity-80 text-xl tracking-widest mb-3 ml-2">
                GAME TYPE
              </Text>
              <View className="flex-row gap-2 mb-6">
                {TYPES.map((t) => {
                  const isBlocked =
                    (devCategory === "Rock Paper Scissors" && t !== "1v1") ||
                    (devCategory === "Hot Potato" && t === "2v2");
                  return (
                    <Pressable
                      key={t}
                      onPress={() => handleDevTypeChange(t)}
                      style={{
                        borderWidth: 3,
                        borderColor: "#000000",
                        height: 48,
                        borderRadius: 14,
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                      className={`flex-1 ${devType === t ? "bg-cyan-300" : "bg-white"} ${isBlocked ? "opacity-35" : ""}`}
                    >
                      <Text className="font-black text-black text-lg">{t}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="text-white font-black opacity-80 text-xl tracking-widest mb-3 ml-2">
                CATEGORY
              </Text>
              <View className="flex-row flex-wrap gap-2 mb-6 border-b-2 border-white/10 pb-6">
                {CATS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => handleDevCategoryChange(c)}
                    style={{
                      borderWidth: 3,
                      borderColor: "#000000",
                      height: 48,
                      borderRadius: 14,
                      justifyContent: "center",
                      alignItems: "center",
                      width: "48%",
                      marginBottom: 8,
                    }}
                    className={devCategory === c ? "bg-pink-300" : "bg-white"}
                  >
                    <Text className="font-black text-black text-xs text-center uppercase">
                      {c}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text className="text-white font-black opacity-80 text-xl tracking-widest mb-3 ml-2">
                PLAYERS ({devPlayers.length} SELECTED)
              </Text>
              <View className="flex-row flex-wrap gap-3 mb-8">
                {players.map((p: any) => {
                  const isSelected = devPlayers.includes(p.id);
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => toggleDevPlayer(p.id)}
                      style={{
                        borderWidth: 3,
                        borderColor: "#000000",
                        borderRadius: 20,
                        paddingHorizontal: 16,
                        paddingVertical: 8,
                      }}
                      className={isSelected ? "bg-emerald-400" : "bg-white"}
                    >
                      <Text className="font-black text-black text-sm">
                        {p.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View className="pt-4 gap-4 pb-12 pl-1">
                <RetroButton
                  title="FORCE START"
                  variant="success"
                  onPress={handleDevStart}
                />
                <RetroButton
                  title="NEXT ROUND: BETTING"
                  variant="success"
                  size="md"
                  onPress={handleDevForceBetting}
                />
                {devNotice?.command === DEV_FORCE_BETTING ? (
                  <DevCommandBanner notice={devNotice} />
                ) : null}
                <RetroButton
                  title="CANCEL"
                  variant="danger"
                  onPress={() => setShowDevModal(false)}
                />
              </View>

              {/* Specialty Card Award Section */}
              <View className="border-t-2 border-white/10 pt-6 mb-8">
                <Text className="text-yellow-400 font-black text-xl tracking-widest mb-3 ml-2 uppercase">
                  AWARD SPECIALTY CARD
                </Text>

                <Text className="text-white font-black opacity-80 text-xs tracking-wider mb-2 ml-2 uppercase">
                  1. SELECT RECIPIENT:
                </Text>
                <View className="flex-row flex-wrap gap-2 mb-4">
                  {players.map((p: any) => {
                    const isTarget = devAwardTargetPlayer === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          playButtonClickSound();
                          setDevAwardTargetPlayer(p.id);
                        }}
                        style={{
                          borderWidth: 3,
                          borderColor: "#000000",
                          borderRadius: 16,
                          paddingHorizontal: 14,
                          paddingVertical: 6,
                        }}
                        className={isTarget ? "bg-amber-400" : "bg-zinc-700"}
                      >
                        <Text
                          className={`font-black text-xs uppercase ${isTarget ? "text-black" : "text-white"}`}
                        >
                          {p.name} {p.id === myPlayer?.id ? "(YOU)" : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text className="text-white font-black opacity-80 text-xs tracking-wider mb-2 ml-2 uppercase">
                  2. CHOOSE CARD TO AWARD:
                </Text>
                <View className="flex-row flex-wrap gap-2 mb-3">
                  {DEV_SPECIALTY_CARDS.map((card) => (
                    <Pressable
                      key={card.id}
                      onPress={() => handleDevAwardCard(card.id)}
                      style={{
                        borderWidth: 3,
                        borderColor: "#000000",
                        borderRadius: 14,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        minWidth: "48%",
                        flexGrow: 1,
                      }}
                      className={card.color}
                    >
                      <Text className="font-black text-black text-xs uppercase tracking-wider text-center">
                        + {card.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {devNotice && devNotice.command !== DEV_FORCE_BETTING ? (
                  <DevCommandBanner notice={devNotice} />
                ) : null}
              </View>
            </ScrollView>
          </View>
        </View>
      )}

      {showPracticeModal && (
        <PracticeModal
          category={currentCategory || displayedCategory}
          onClose={() => setShowPracticeModal(false)}
        />
      )}

      {/* Temp Floating Action Button to Draw Random Specialty Card */}
      {/* <View style={{ position: "absolute", bottom: 28, right: 20, zIndex: 9999 }}>
        <TouchableOpacity
          onPress={drawRandomSpecialtyCard}
          style={{
            backgroundColor: "#f59e0b",
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 30,
            borderWidth: 3,
            borderColor: "#000000",
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 4,
            elevation: 8,
          }}
        >
          <Ionicons name="card" size={20} color="#000000" />
          <Text className="font-black text-black text-xs uppercase tracking-wider">
            SPECIALTY CARD
          </Text>
        </TouchableOpacity>
      </View> */}

      <SpecialtyCardModal
        visible={showSpecialtyModal}
        card={drawnSpecialtyCard}
        onClose={() => setShowSpecialtyModal(false)}
        onDrawNew={drawRandomSpecialtyCard}
      />

      <CardDock key={clientMatchGeneration} />
      <CardAwardPopup />
      <CardAnnouncementPopup />
    </View>
  );
}

function DevCommandBanner({ notice }: { notice: DevCommandNotice }) {
  return (
    <View
      className={`border-4 border-black rounded-2xl px-3 py-2 mb-3 ${notice.ok ? "bg-emerald-400" : "bg-amber-400"}`}
    >
      <Text className="text-black font-black text-xs text-center">{notice.message}</Text>
    </View>
  );
}

function WheelHoldNotice({
  cardId,
  isDark,
}: {
  cardId: string;
  isDark: boolean;
}) {
  const title =
    cardId === "WILD CARD" ? "Waiting for Wild Card" : "Waiting for Respin";

  return (
    <View className="items-center mb-2">
      <View
        className={`px-3 py-1 rounded-full border-2 ${isDark ? "border-white bg-purple-500" : "border-black bg-purple-300"}`}
      >
        <Text className="text-black font-black text-xs text-center">
          {title}
        </Text>
      </View>
      <Text
        className={`mt-1 font-black text-xs text-center ${isDark ? "text-yellow-300" : "text-black"}`}
      >
        Hold on, the wheel is locked
      </Text>
    </View>
  );
}
