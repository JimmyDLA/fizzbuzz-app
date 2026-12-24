import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { getCardConfig, SpecialtyCardType } from "../constants/specialtyCards";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { colyseusService } from "../store/colyseusService";
import { setCardError } from "../store/lobbySlice";
import { selectRoundIsBetting } from "../store/selectors";
import { RootState } from "../store/store";
import {
  EARNED_THIS_ROUND_MESSAGE,
  hasUsableCopy,
  isCardLockedThisRound,
  readEarnedRounds,
  USABLE_NEXT_ROUND_HINT,
} from "../utils/cardRound";
import {
  CARD_DOCK_BORDER_WIDTH,
  CARD_DOCK_DRAWER_INITIAL,
  CARD_DOCK_HANDLE_WIDTH,
  CARD_DOCK_SHADOW_OFFSET,
  CARD_DOCK_TAB_HEIGHT,
  CARD_DOCK_TAB_RADIUS,
  CARD_DOCK_TAB_WIDTH,
  CARD_DOCK_TRAY_RADIUS,
  CARD_DOCK_Z_INDEX,
  cardDockAnimationMs,
  cardDockBottomOffset,
  cardDockChipOpacity,
  cardDockCountLabel,
  cardDockIsVisible,
  cardDockSwipeCloses,
  cardDockSwipeOpens,
  cardDockThemeTokens,
  cardDockTrayWidth,
  reduceCardDockDrawer,
  type CardDockSurface,
} from "../utils/cardDockDrawer";
import { colorThemeFromStore } from "../utils/hubTheme";
import { findLocalPlayer } from "../utils/localPlayer";
import {
  EXCLUDED_2V2_CATEGORIES,
  MINI_GAME_CATEGORIES,
  connectedPlayerIds,
  everyonePlaysRoster,
  resolveMatchMode,
  selectableMatchModes,
} from "../utils/miniGameCatalog";
import { respinUseButton } from "../utils/respin";
import { holderDrinksToPass } from "../utils/shieldPass";
import {
  passPenaltyPhrase,
  shieldActivationHint,
  shieldTargetPrompt,
  shieldUnavailableReason,
} from "../utils/penaltyCopy";
import { playButtonClickSound } from "../utils/sound";
import { RetroButton } from "./RetroButton";
import { SpecialtyCard } from "./SpecialtyCard";

const ALL_CATEGORIES = MINI_GAME_CATEGORIES;

const EXCLUDED_TURBO_GAMES = ["Hot Potato", "Simon Says"];

export function CardDock({
  surface = "chart",
  reserveDevControls = false,
}: {
  surface?: CardDockSurface;
  reserveDevControls?: boolean;
}) {
  const {
    players,
    playerName,
    sessionId,
    gamePhase,
    selectedPlayers,
    currentCategory,
    lastLosers,
    drinkChains,
    pendingCardAward,
    roundCount,
    wheelLanded,
    matchKind,
    gameMode,
    theme,
  } = useSelector((state: RootState) => state.lobby);
  const isBettingRound = useSelector(selectRoundIsBetting);
  const dispatch = useDispatch();

  const myPlayer = findLocalPlayer(players, sessionId, playerName);
  const myCards: string[] = myPlayer?.cards || [];
  const earnedRounds = readEarnedRounds(myPlayer?.earnedRounds);

  const colorTheme = colorThemeFromStore(theme);
  const tokens = cardDockThemeTokens(colorTheme);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const trayWidth = cardDockTrayWidth(windowWidth);
  const bottomOffset = cardDockBottomOffset({
    surface,
    bottomInset: insets.bottom,
    gamePhase,
    reserveDevControls,
  });
  const dockVisible = cardDockIsVisible(myCards.length, gamePhase);
  const countLabel = cardDockCountLabel(myCards.length);

  const [drawer, setDrawer] = useState(CARD_DOCK_DRAWER_INITIAL);
  const slide = useRef(new Animated.Value(0)).current;

  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(
    null,
  );
  const [trackedHandLength, setTrackedHandLength] = useState(myCards.length);
  if (trackedHandLength !== myCards.length) {
    setTrackedHandLength(myCards.length);
    if (selectedCardIndex != null && selectedCardIndex >= myCards.length) {
      setSelectedCardIndex(null);
    }
  }
  const [showWildModal, setShowWildModal] = useState(false);
  const [showShieldModal, setShowShieldModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORIES[0]);
  const [selectedType, setSelectedType] = useState("BR");
  const [activeAccordion, setActiveAccordion] = useState<"type" | "category">(
    "type",
  );

  const connectedIds = connectedPlayerIds(players);
  const connectedCount = connectedIds.length;
  const wildModeOptions = selectableMatchModes(connectedCount, selectedCategory);
  const wildRoster = everyonePlaysRoster(connectedIds);
  const wildType = isBettingRound
    ? "BR"
    : resolveMatchMode(selectedType, connectedCount, selectedCategory);

  useEffect(() => {
    if (!dockVisible || (myCards.length > 2 && !pendingCardAward)) {
      setDrawer((current) => reduceCardDockDrawer(current, { type: "hide" }));
    }
  }, [dockVisible, myCards.length, pendingCardAward]);

  useEffect(() => {
    Animated.timing(slide, {
      toValue: drawer.expanded ? 1 : 0,
      duration: cardDockAnimationMs(reduceMotion),
      useNativeDriver: true,
    }).start();
  }, [drawer.expanded, reduceMotion, slide]);

  const tabPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (cardDockSwipeOpens(gesture.dx)) {
            playButtonClickSound();
            setDrawer((current) =>
              reduceCardDockDrawer(current, { type: "open" }),
            );
          }
        },
      }),
    [],
  );

  const trayPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (cardDockSwipeCloses(gesture.dx)) {
            playButtonClickSound();
            setDrawer((current) =>
              reduceCardDockDrawer(current, { type: "collapse" }),
            );
          }
        },
      }),
    [],
  );

  if (!myPlayer) return null;

  const selectedCardId =
    selectedCardIndex != null ? myCards[selectedCardIndex] : undefined;

  const notifyEarnedThisRound = (cardId: string) => {
    dispatch(
      setCardError({
        cardId,
        code: "earned_this_round",
        message: EARNED_THIS_ROUND_MESSAGE,
      }),
    );
  };

  const cardIsLocked = (index: number) =>
    isCardLockedThisRound(earnedRounds, index, gamePhase, roundCount);

  // Hand Overflow Prompt (Max 2 cards) - only show when no pending card award popup is open
  const isOverflow = myCards.length > 2 && !pendingCardAward;
  const drinksToPass = holderDrinksToPass(myPlayer.id, drinkChains, lastLosers);
  // Latest wheelLanded, so Use updates while the detail view is open.
  const respinUse = respinUseButton({ wheelLanded, phase: gamePhase });

  const handleUseCard = (cardId: string, index: number) => {
    const cardKey = cardId.toLowerCase().replace(/\s+/g, "_");
    // Disabled Use sends nothing and leaves the card in hand.
    if (cardKey === "respin" && !cardIsLocked(index) && !respinUse.sendsUse) {
      return;
    }
    playButtonClickSound();
    if (cardIsLocked(index)) {
      notifyEarnedThisRound(cardId);
      setSelectedCardIndex(null);
      return;
    }

    if (cardKey === "wild_card" || cardKey === "wildcard") {
      const openingCategory = ALL_CATEGORIES[0];
      setSelectedCategory(openingCategory);
      if (isBettingRound) {
        setSelectedType("BR");
        setActiveAccordion("category");
      } else {
        setSelectedType(
          resolveMatchMode("BR", connectedCount, openingCategory),
        );
        setActiveAccordion("type");
      }
      setSelectedCardIndex(null);
      setShowWildModal(true);
      return;
    }

    if (cardKey === "shield") {
      const amILoser = lastLosers.includes(myPlayer.id);
      if (!amILoser && gamePhase === "resolution") {
        return;
      }
      setSelectedCardIndex(null);
      setShowShieldModal(true);
      return;
    }

    // Direct activation for TURBO, DOUBLE POINTS, and Respin.
    // Respin only reaches this send when Use is enabled.
    colyseusService.useCard(cardId);
    setSelectedCardIndex(null);
  };

  const handleSelectType = (type: string) => {
    playButtonClickSound();
    const nextType = resolveMatchMode(type, connectedCount, selectedCategory);
    setSelectedType(nextType);

    // If 2v2 selected and current category is invalid for 2v2, reset category.
    // Screen Painting, Hot Potato, Simon Says, and Perfection are BR-only.
    if (nextType === "2v2" && EXCLUDED_2V2_CATEGORIES.includes(selectedCategory)) {
      setSelectedCategory("Tapping Race");
    }
  };

  const handleSelectCategory = (cat: string) => {
    playButtonClickSound();
    setSelectedCategory(cat);
    setSelectedType(resolveMatchMode(selectedType, connectedCount, cat));
  };

  const isWildSelectionValid = (): boolean => {
    if (connectedCount < 2) return false;
    if (wildType === "2v2") return connectedCount === 4;
    return true;
  };

  const handleConfirmWildCard = () => {
    if (!isWildSelectionValid()) return;
    playButtonClickSound();
    if (
      !hasUsableCopy(myCards, earnedRounds, "wild_card", gamePhase, roundCount)
    ) {
      notifyEarnedThisRound("WILD CARD");
      setShowWildModal(false);
      return;
    }
    colyseusService.useCard("WILD CARD", {
      category: selectedCategory,
      type: wildType,
      selectedPlayers: wildRoster,
    });
    setShowWildModal(false);
    setSelectedCardIndex(null);
  };

  const handleConfirmShield = (targetPlayerId: string) => {
    playButtonClickSound();
    if (
      !hasUsableCopy(myCards, earnedRounds, "shield", gamePhase, roundCount)
    ) {
      notifyEarnedThisRound("SHIELD");
      setShowShieldModal(false);
      return;
    }
    colyseusService.useCard("SHIELD", { targetPlayerId });
    setShowShieldModal(false);
    setSelectedCardIndex(null);
  };

  const handleDiscard = (cardIndex: number) => {
    playButtonClickSound();
    colyseusService.discardCard(cardIndex);
    setSelectedCardIndex(null);
  };

  const checkCardStatus = (
    cardId: string,
    index: number,
  ): { playable: boolean; locked: boolean; reason?: string } => {
    if (cardIsLocked(index)) {
      return { playable: false, locked: true, reason: USABLE_NEXT_ROUND_HINT };
    }

    const norm = cardId.toLowerCase().replace(/\s+/g, "_");

    if (
      gamePhase !== "wheel" &&
      gamePhase !== "chart" &&
      gamePhase !== "resolution"
    ) {
      return {
        playable: false,
        locked: false,
        reason: "Cards cannot be used right now",
      };
    }

    if (norm === "respin") {
      // Use sends only after the wheel lands, on chart or wheel. The chip
      // still opens the detail view while this is false. A missing
      // wheelLanded keeps today's chart/wheel window (see respinUseButton).
      if (respinUse.sendsUse) {
        return { playable: true, locked: false };
      }
      return {
        playable: false,
        locked: false,
        reason:
          "Play it on the chart or after the wheel lands, before the countdown",
      };
    }

    if (norm === "wild_card") {
      if (gamePhase === "wheel" || gamePhase === "chart") {
        return { playable: true, locked: false };
      }
      return {
        playable: false,
        locked: false,
        reason:
          "Play it on the chart or after the wheel lands, before the countdown",
      };
    }

    if (norm === "turbo") {
      if (gamePhase !== "wheel" && gamePhase !== "chart") {
        return {
          playable: false,
          locked: false,
          reason: "Only playable during Wheel Phase",
        };
      }
      if (!selectedPlayers.includes(myPlayer.id)) {
        return {
          playable: false,
          locked: false,
          reason: "You are not participating in this minigame",
        };
      }
      if (EXCLUDED_TURBO_GAMES.includes(currentCategory)) {
        return {
          playable: false,
          locked: false,
          reason: "Turbo cannot be used for this minigame",
        };
      }
      return { playable: true, locked: false };
    }

    if (norm === "double_points") {
      if (gamePhase !== "wheel" && gamePhase !== "chart") {
        return {
          playable: false,
          locked: false,
          reason: "Only playable during Wheel Phase",
        };
      }
      if (!selectedPlayers.includes(myPlayer.id)) {
        return {
          playable: false,
          locked: false,
          reason: "You are not participating in this minigame",
        };
      }
      return { playable: true, locked: false };
    }

    if (norm === "shield") {
      if (gamePhase === "resolution" && lastLosers.includes(myPlayer.id)) {
        return { playable: true, locked: false };
      }
      return {
        playable: false,
        locked: false,
        reason: shieldUnavailableReason(matchKind, gameMode),
      };
    }

    return { playable: false, locked: false };
  };

  const selectedStatus =
    selectedCardId != null && selectedCardIndex != null
      ? checkCardStatus(selectedCardId, selectedCardIndex)
      : null;
  const selectedIsRespin =
    selectedCardId != null &&
    selectedCardId.toLowerCase().replace(/\s+/g, "_") === "respin";
  // Other cards still hide Use when they cannot be played. Respin keeps the
  // button on screen and disables it until the wheel gate allows the send.
  const showUseButton =
    selectedStatus != null &&
    (selectedIsRespin ? !selectedStatus.locked : selectedStatus.playable);
  const respinUseDisabled = selectedIsRespin && respinUse.disabled;

  const availableCategories =
    wildType === "2v2"
      ? ALL_CATEGORIES.filter((cat) => !EXCLUDED_2V2_CATEGORIES.includes(cat))
      : ALL_CATEGORIES;

  const openDrawer = () => {
    playButtonClickSound();
    setDrawer((current) => reduceCardDockDrawer(current, { type: "open" }));
  };

  const collapseDrawer = () => {
    playButtonClickSound();
    setDrawer((current) => reduceCardDockDrawer(current, { type: "collapse" }));
  };

  const dismissDrawer = () => {
    setDrawer((current) => reduceCardDockDrawer(current, { type: "outside" }));
  };

  const trayTranslateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [trayWidth + CARD_DOCK_SHADOW_OFFSET, 0],
  });

  return (
    <>
      {/* Right-edge pull tab. Hidden at 0 cards; chart / wheel / resolution only. */}
      {dockVisible && (
        <View
          pointerEvents="box-none"
          style={[styles.overlay, { zIndex: CARD_DOCK_Z_INDEX, elevation: CARD_DOCK_Z_INDEX }]}
        >
          {drawer.expanded && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close your cards"
              onPress={dismissDrawer}
              style={styles.backdrop}
            />
          )}

          {!drawer.expanded && (
            <View
              pointerEvents="box-none"
              style={[styles.tabAnchor, { bottom: bottomOffset }]}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.tabShadow,
                  { backgroundColor: tokens.shadow },
                ]}
              />
              <View
                {...tabPan.panHandlers}
                style={[
                  styles.tabFace,
                  {
                    backgroundColor: tokens.tabFill,
                    borderColor: tokens.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Your cards, ${countLabel}`}
                  onPress={openDrawer}
                  style={styles.tabPress}
                >
                  <View style={styles.grip} accessibilityElementsHidden>
                    <View style={[styles.gripDot, { backgroundColor: tokens.grip }]} />
                    <View style={[styles.gripDot, { backgroundColor: tokens.grip }]} />
                    <View style={[styles.gripDot, { backgroundColor: tokens.grip }]} />
                  </View>
                  <PlayingCardsMark color={tokens.tabInk} />
                  <Text style={[styles.tabCount, { color: tokens.tabInk }]}>
                    {countLabel}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          <Animated.View
            pointerEvents={drawer.expanded ? "auto" : "none"}
            {...trayPan.panHandlers}
            style={[
              styles.trayAnchor,
              {
                bottom: bottomOffset,
                width: trayWidth,
                transform: [{ translateX: trayTranslateX }],
              },
            ]}
          >
            <View
              pointerEvents="none"
              style={[
                styles.trayShadow,
                { backgroundColor: tokens.shadow },
              ]}
            />
            <View
              style={[
                styles.trayFace,
                {
                  backgroundColor: tokens.trayFill,
                  borderColor: tokens.border,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Collapse your cards"
                onPress={collapseDrawer}
                style={[
                  styles.handle,
                  {
                    backgroundColor: tokens.handleFill,
                    borderRightColor: tokens.border,
                  },
                ]}
              >
                <Text style={[styles.handleGlyph, { color: tokens.handleInk }]}>
                  {">"}
                </Text>
              </Pressable>

              <View style={styles.trayBody}>
                <View style={styles.headerRow}>
                  <PlayingCardsMark color={tokens.headerInk} size={16} />
                  <Text
                    style={[styles.headerTitle, { color: tokens.headerInk }]}
                    numberOfLines={1}
                  >
                    YOUR CARDS
                  </Text>
                  <View
                    style={[
                      styles.countBadge,
                      { backgroundColor: tokens.badgeFill },
                    ]}
                  >
                    <Text style={[styles.countBadgeText, { color: tokens.badgeInk }]}>
                      {countLabel}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardRow}>
                  {myCards.slice(0, 2).map((cardId, index) => {
                    const config = getCardConfig(cardId);
                    const status = checkCardStatus(cardId, index);
                    const opacity = cardDockChipOpacity(
                      status.locked,
                      status.playable,
                    );

                    const face = (
                      <View
                        className={config.colorClass}
                        style={[
                          styles.cardFace,
                          {
                            borderColor: tokens.border,
                            opacity,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.cardName, { color: tokens.cardInk }]}
                          numberOfLines={2}
                        >
                          {config.name}
                        </Text>
                        {status.playable && !status.locked && (
                          <View
                            style={[
                              styles.pulseDot,
                              { backgroundColor: tokens.pulseDot },
                            ]}
                          />
                        )}
                      </View>
                    );

                    return (
                      <View
                        key={`${cardId}-${index}`}
                        style={styles.cardSlot}
                      >
                        <View
                          pointerEvents="none"
                          style={[
                            styles.cardShadow,
                            { backgroundColor: tokens.shadow },
                          ]}
                        />
                        {status.locked ? (
                          <View
                            accessibilityState={{ disabled: true }}
                            accessibilityLabel={`${config.name}, locked`}
                          >
                            {face}
                          </View>
                        ) : (
                          <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={config.name}
                            onPress={() => {
                              playButtonClickSound();
                              setDrawer((current) =>
                                reduceCardDockDrawer(current, {
                                  type: "cardPress",
                                  index,
                                }),
                              );
                              setSelectedCardIndex(index);
                            }}
                          >
                            {face}
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          </Animated.View>
        </View>
      )}

      {/* Overflow Discard Modal (When > 2 cards) */}
      <Modal
        visible={isOverflow}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View className="flex-1 bg-black/80 justify-center items-center p-6">
          <View className="w-full max-w-sm bg-zinc-900 border-4 border-amber-400 rounded-3xl p-6 items-center shadow-2xl">
            <Ionicons name="alert-circle" size={48} color="#F59E0B" />
            <Text className="text-white font-black text-xl uppercase tracking-wider text-center mt-2">
              HAND OVERFLOW
            </Text>
            <Text className="text-zinc-400 font-bold text-xs uppercase text-center mt-1 mb-4">
              Maximum 2 cards allowed. Discard 1 card to continue:
            </Text>

            <View className="w-full gap-3">
              {myCards.map((cardId, idx) => {
                const config = getCardConfig(cardId);
                const locked = cardIsLocked(idx);
                return (
                  <View
                    key={idx}
                    className="flex-row justify-between items-center bg-zinc-800 p-3 rounded-2xl border-2 border-black"
                  >
                    <View className="flex-1 mr-2">
                      <View className="flex-row items-center gap-2">
                        <View
                          className={`w-3 h-3 rounded-full ${config.colorClass}`}
                          style={{ opacity: locked ? 0.45 : 1 }}
                        />
                        <Text
                          className="text-white font-black text-sm uppercase"
                          style={{ opacity: locked ? 0.45 : 1 }}
                          numberOfLines={1}
                        >
                          {config.name}
                        </Text>
                      </View>
                      {locked && (
                        <Text className="text-amber-400 font-black text-[10px] uppercase mt-1 ml-5">
                          {USABLE_NEXT_ROUND_HINT}
                        </Text>
                      )}
                    </View>
                    <RetroButton
                      title="DISCARD"
                      variant="danger"
                      size="sm"
                      style={{ width: 110 }}
                      onPress={() => handleDiscard(idx)}
                    />
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* Selected Card Action Modal */}
      {selectedCardId && selectedCardIndex != null && selectedStatus && (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedCardIndex(null)}
        >
          <View className="flex-1 bg-black/80 justify-center items-center p-6 z-[9999]">
            <TouchableOpacity
              style={StyleSheet.absoluteFillObject}
              onPress={() => setSelectedCardIndex(null)}
            />
            <View className="w-full max-w-sm items-center">
              <SpecialtyCard
                type={getCardConfig(selectedCardId).id as SpecialtyCardType}
                size="xl"
                isDisabled={selectedStatus.locked}
              />

              {/* When to Use Hint Box */}
              <View className="mt-3 bg-zinc-900 border-2 border-purple-500/60 px-4 py-2.5 rounded-2xl w-full">
                <Text className="text-purple-400 font-black text-[10px] tracking-widest uppercase text-center mb-0.5">
                  WHEN TO USE
                </Text>
                <Text className="text-zinc-300 font-bold text-xs text-center uppercase">
                  {getCardConfig(selectedCardId).id === "shield"
                    ? shieldActivationHint(matchKind, gameMode)
                    : getCardConfig(selectedCardId).activationHint}
                </Text>
              </View>

              {selectedStatus.reason && !selectedStatus.playable && (
                <View className="mt-3 bg-black/80 px-4 py-2 rounded-xl border border-zinc-700 w-full">
                  <Text className="text-amber-400 font-bold text-xs text-center uppercase">
                    {selectedStatus.reason}
                  </Text>
                </View>
              )}

              <View className="w-full flex-row justify-center mt-4 gap-2">
                {showUseButton && (
                  <RetroButton
                    title="ACTIVATE"
                    variant="success"
                    size="md"
                    disabled={respinUseDisabled}
                    accessibilityState={
                      selectedIsRespin
                        ? { disabled: respinUse.accessibilityDisabled }
                        : undefined
                    }
                    onPress={() => {
                      if (selectedIsRespin && !respinUse.sendsUse) return;
                      handleUseCard(selectedCardId, selectedCardIndex);
                    }}
                    style={
                      respinUseDisabled
                        ? { flex: 1, opacity: respinUse.opacity }
                        : { flex: 1 }
                    }
                  />
                )}
                <RetroButton
                  title="CLOSE"
                  variant="secondary"
                  size="md"
                  onPress={() => setSelectedCardIndex(null)}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Wild Card Selector Modal: category, and mode only when 2v2 is legal. */}
      <Modal
        visible={showWildModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowWildModal(false);
          setSelectedCardIndex(null);
        }}
      >
        <View className="flex-1 bg-black/90 justify-center items-center p-4">
          <View className="w-full max-w-md bg-zinc-900 border-4 border-purple-500 rounded-3xl p-5 max-h-[90%]">
            <Text className="text-purple-400 font-black text-2xl uppercase tracking-widest text-center mb-4">
              WILD CARD SELECTION
            </Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              className="gap-3 mb-4"
            >
              {/* Accordion 1: Game Type */}
              <View className="border-2 border-zinc-700 rounded-2xl overflow-hidden bg-zinc-800/80">
                <TouchableOpacity
                  onPress={() => {
                    playButtonClickSound();
                    setActiveAccordion(
                      activeAccordion === "type" ? ("category" as any) : "type",
                    );
                  }}
                  className="flex-row justify-between items-center px-4 py-3 bg-zinc-800"
                >
                  <Text className="text-white font-black text-xs uppercase tracking-wider">
                    1. GAME TYPE (
                    {isBettingRound ? "BATTLE ROYALE" : wildType})
                  </Text>
                  <Ionicons
                    name={
                      activeAccordion === "type" ? "chevron-up" : "chevron-down"
                    }
                    size={18}
                    color="#ffffff"
                  />
                </TouchableOpacity>

                {activeAccordion === "type" && isBettingRound && (
                  <View className="p-3">
                    <View className="bg-amber-400 border-2 border-black rounded-xl py-2.5 items-center">
                      <Text className="text-black font-black text-xs uppercase">
                        Battle Royale
                      </Text>
                    </View>
                    <Text className="text-amber-200 font-bold text-[11px] text-center mt-2 uppercase">
                      You can change the game. The mode stays Battle Royale.
                    </Text>
                  </View>
                )}

                {activeAccordion === "type" && !isBettingRound && wildModeOptions.length === 1 && (
                  <View className="p-3">
                    <View className="bg-amber-400 border-2 border-black rounded-xl py-2.5 items-center">
                      <Text className="text-black font-black text-xs uppercase">
                        Battle Royale
                      </Text>
                    </View>
                    <Text className="text-amber-200 font-bold text-[11px] text-center mt-2 uppercase">
                      Every connected player plays. 2v2 needs exactly 4 players and a 2v2 game.
                    </Text>
                  </View>
                )}

                {activeAccordion === "type" && !isBettingRound && wildModeOptions.length > 1 && (
                  <View className="p-3 flex-row gap-2">
                    {wildModeOptions.map((t) => (
                      <TouchableOpacity
                        key={t}
                        onPress={() => handleSelectType(t)}
                        className={`flex-1 py-2.5 rounded-xl border-2 border-black items-center ${wildType === t ? "bg-amber-400" : "bg-zinc-700"}`}
                      >
                        <Text className="text-black font-black text-xs uppercase">
                          {t}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Accordion 2: Game Category */}
              <View className="border-2 border-zinc-700 rounded-2xl overflow-hidden bg-zinc-800/80">
                <TouchableOpacity
                  onPress={() => {
                    playButtonClickSound();
                    setActiveAccordion(
                      activeAccordion === "category" ? "type" : "category",
                    );
                  }}
                  className="flex-row justify-between items-center px-4 py-3 bg-zinc-800"
                >
                  <Text className="text-white font-black text-xs uppercase tracking-wider">
                    2. CATEGORY ({selectedCategory})
                  </Text>
                  <Ionicons
                    name={
                      activeAccordion === "category"
                        ? "chevron-up"
                        : "chevron-down"
                    }
                    size={18}
                    color="#ffffff"
                  />
                </TouchableOpacity>

                {activeAccordion === "category" && (
                  <View className="p-3 flex-row flex-wrap gap-2">
                    {availableCategories.map((cat) => (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => handleSelectCategory(cat)}
                        className={`px-3 py-2 rounded-xl border-2 border-black ${selectedCategory === cat ? "bg-purple-500" : "bg-zinc-700"}`}
                      >
                        <Text className="text-white font-black text-xs uppercase">
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              <View className="border-2 border-zinc-700 rounded-2xl overflow-hidden bg-zinc-800/80 px-4 py-3">
                <Text className="text-amber-200 font-bold text-[11px] text-center uppercase">
                  Every connected player plays. There is no player picker.
                </Text>
              </View>
            </ScrollView>

            <View className="flex-row justify-between gap-3">
              <RetroButton
                title="CANCEL"
                variant="danger"
                size="md"
                onPress={() => {
                  setShowWildModal(false);
                  setSelectedCardIndex(null);
                }}
                style={{ flex: 1 }}
              />
              <RetroButton
                title="LOCK IN GAME"
                variant="success"
                size="md"
                disabled={!isWildSelectionValid()}
                onPress={handleConfirmWildCard}
                style={{ flex: 1, opacity: isWildSelectionValid() ? 1 : 0.5 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Shield Target Picker Modal */}
      <Modal
        visible={showShieldModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowShieldModal(false);
          setSelectedCardIndex(null);
        }}
      >
        <View className="flex-1 bg-black/90 justify-center items-center p-6">
          <View className="w-full max-w-sm bg-zinc-900 border-4 border-pink-500 rounded-3xl p-6 items-center">
            <Ionicons name="shield-checkmark" size={48} color="#EC4899" />
            <Text className="text-pink-400 font-black text-xl uppercase tracking-wider text-center mt-2 mb-1">
              SHIELD ACTIVATED
            </Text>
            <Text className="text-zinc-400 font-bold text-xs uppercase text-center mb-4">
              {shieldTargetPrompt(matchKind, gameMode)}
            </Text>

            <View className="w-full gap-2 mb-6">
              {players
                .filter((p) => p.id !== myPlayer.id)
                .map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => handleConfirmShield(p.id)}
                    className="w-full bg-pink-500/20 border-2 border-pink-500 py-3 rounded-2xl items-center"
                  >
                    <Text className="text-pink-300 font-black text-sm uppercase">
                      PASS {passPenaltyPhrase(drinksToPass, matchKind, gameMode)} TO {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>

            <RetroButton
              title="CANCEL"
              variant="secondary"
              size="md"
              onPress={() => {
                setShowShieldModal(false);
                setSelectedCardIndex(null);
              }}
              style={{ width: "100%" }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

function PlayingCardsMark({
  color,
  size = 22,
}: {
  color: string;
  size?: number;
}) {
  return (
    <MaterialCommunityIcons
      name="cards-playing-outline"
      size={size}
      color={color}
    />
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "transparent",
  },
  tabAnchor: {
    position: "absolute",
    right: 0,
    width: CARD_DOCK_TAB_WIDTH + CARD_DOCK_SHADOW_OFFSET,
    height: CARD_DOCK_TAB_HEIGHT + CARD_DOCK_SHADOW_OFFSET,
  },
  tabShadow: {
    position: "absolute",
    top: CARD_DOCK_SHADOW_OFFSET,
    left: 0,
    width: CARD_DOCK_TAB_WIDTH,
    height: CARD_DOCK_TAB_HEIGHT,
    borderTopLeftRadius: CARD_DOCK_TAB_RADIUS,
    borderBottomLeftRadius: CARD_DOCK_TAB_RADIUS,
  },
  tabFace: {
    position: "absolute",
    top: 0,
    right: 0,
    width: CARD_DOCK_TAB_WIDTH,
    height: CARD_DOCK_TAB_HEIGHT,
    borderTopLeftRadius: CARD_DOCK_TAB_RADIUS,
    borderBottomLeftRadius: CARD_DOCK_TAB_RADIUS,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: CARD_DOCK_BORDER_WIDTH,
    borderRightWidth: 0,
    overflow: "hidden",
  },
  tabPress: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 6,
    gap: 4,
  },
  grip: {
    position: "absolute",
    left: 5,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    gap: 3,
  },
  gripDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  tabCount: {
    fontWeight: "900",
    fontSize: 13,
    letterSpacing: 0.4,
  },
  trayAnchor: {
    position: "absolute",
    right: 0,
  },
  trayShadow: {
    position: "absolute",
    top: CARD_DOCK_SHADOW_OFFSET,
    left: 0,
    right: CARD_DOCK_SHADOW_OFFSET,
    bottom: -CARD_DOCK_SHADOW_OFFSET,
    borderTopLeftRadius: CARD_DOCK_TRAY_RADIUS,
    borderBottomLeftRadius: CARD_DOCK_TRAY_RADIUS,
  },
  trayFace: {
    marginLeft: CARD_DOCK_SHADOW_OFFSET,
    borderTopLeftRadius: CARD_DOCK_TRAY_RADIUS,
    borderBottomLeftRadius: CARD_DOCK_TRAY_RADIUS,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: CARD_DOCK_BORDER_WIDTH,
    borderRightWidth: 0,
    flexDirection: "row",
    overflow: "hidden",
    minHeight: 108,
  },
  handle: {
    width: CARD_DOCK_HANDLE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: CARD_DOCK_BORDER_WIDTH,
  },
  handleGlyph: {
    fontWeight: "900",
    fontSize: 20,
    lineHeight: 22,
  },
  trayBody: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    flex: 1,
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 1.1,
  },
  countBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  countBadgeText: {
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 0.4,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
  },
  cardSlot: {
    flex: 1,
    minWidth: 0,
    paddingRight: 3,
    paddingBottom: 3,
  },
  cardShadow: {
    position: "absolute",
    top: 3,
    left: 3,
    right: 0,
    bottom: 0,
    borderRadius: 12,
  },
  cardFace: {
    minHeight: 44,
    borderWidth: 2.5,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  cardName: {
    flexShrink: 1,
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 0.6,
    textAlign: "center",
    textTransform: "uppercase",
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
