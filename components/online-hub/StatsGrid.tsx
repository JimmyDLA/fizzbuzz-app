import { Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import type { StatsRow } from "../../utils/friends";
import { ONLINE_STATS_PENALTY_LABEL } from "../../utils/penaltyCopy";

const ITEMS: { key: keyof Omit<StatsRow, "user_id">; label: string }[] = [
  { key: "games_played", label: "GAMES" },
  { key: "wins", label: "WINS" },
  { key: "drinks_taken", label: ONLINE_STATS_PENALTY_LABEL },
  { key: "best_win_streak", label: "BEST STREAK" },
];

export function StatsGrid({ stats }: { stats: StatsRow }) {
  const hub = useHubTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
      {ITEMS.map((item) => (
        <View
          key={item.key}
          style={{
            width: "47%",
            backgroundColor: hub.whiteFill,
            borderWidth: 2,
            borderColor: hub.border,
            borderRadius: 12,
            padding: 10,
          }}
        >
          <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 10, letterSpacing: 0.5 }}>
            {item.label}
          </Text>
          <Text className={`${hub.inkClass} font-black`} style={{ fontSize: 20, marginTop: 2 }}>
            {stats[item.key]}
          </Text>
        </View>
      ))}
    </View>
  );
}
