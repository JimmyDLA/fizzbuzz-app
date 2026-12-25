import { StyleSheet, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { selectDisplayedGameType, selectRoundIsBetting } from "../store/selectors";
import { RootState } from "../store/store";
import { bettingPotBadge } from "../utils/bettingPotBadge";
import { CoinIcon } from "./CoinIcon";

function useBettingTheme() {
  const lobby = useSelector((state: RootState) => state.lobby);
  return { lobby, isDark: lobby.theme === "dark" };
}

/**
 * Distinct from the Round X/N badge. It never repeats that label.
 */
export function BettingRoundMark({ className = "" }: { className?: string }) {
  const { isDark } = useBettingTheme();
  const betting = useSelector(selectRoundIsBetting);
  if (!betting) return null;

  return (
    <View
      className={`self-center px-4 py-1 rounded-full border-2 ${isDark ? "border-white bg-amber-400" : "border-black bg-yellow-300"} ${className}`}
    >
      <Text className="text-black font-black text-xs tracking-widest uppercase text-center">
        Betting round
      </Text>
    </View>
  );
}

/**
 * Ready Up modal pill. Same height, radius, border, and yellow fill as Round X/Y.
 * Hidden when the round on screen is not a betting round.
 */
export function BettingPotMark({ className = "" }: { className?: string }) {
  const { lobby, isDark } = useBettingTheme();
  const betting = useSelector(selectRoundIsBetting);
  const badge = bettingPotBadge({
    isBettingRound: betting,
    bettingPot: lobby.bettingPot,
    bettingRoundPot: lobby.bettingRound?.pot,
  });
  if (!badge.visible || badge.label == null) return null;

  return (
    <View
      className={`flex-row items-center self-center max-w-full px-4 py-1 rounded-full border-2 ${isDark ? "border-white bg-yellow-400" : "border-black bg-yellow-300"} ${className}`}
      accessibilityLabel={`${badge.label} coins`}
    >
      <Text
        className="text-black font-black text-xs tracking-widest uppercase text-center"
        numberOfLines={1}
      >
        {badge.label}
      </Text>
      <CoinIcon size="sm" className="ml-1.5" />
    </View>
  );
}

/** Clear banner on the chart, before the spin. */
export function BettingRoundBanner() {
  const { lobby, isDark } = useBettingTheme();
  const betting = useSelector(selectRoundIsBetting);
  const modeLabel = useSelector(selectDisplayedGameType);
  if (!betting || lobby.gamePhase !== "chart") return null;

  return (
    <View className="w-full mb-4 relative">
      <View
        style={[StyleSheet.absoluteFillObject, { borderRadius: 24, top: 4, left: 4 }]}
        className={isDark ? "bg-white" : "bg-black"}
      />
      <View
        style={{
          borderRadius: 24,
          borderWidth: 4,
          borderColor: isDark ? "#ffffff" : "#000000",
          paddingHorizontal: 16,
          paddingVertical: 14,
          alignItems: "center",
        }}
        className={isDark ? "bg-amber-400" : "bg-yellow-300"}
      >
        <Text className="text-black text-2xl font-black uppercase text-center tracking-wider">
          Betting round
        </Text>
        <Text className="text-black font-black text-xs uppercase tracking-widest text-center mt-1">
          {modeLabel} · stake up to 3 points
        </Text>
      </View>
    </View>
  );
}
