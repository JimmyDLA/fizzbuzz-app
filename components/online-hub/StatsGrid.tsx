import { Text, View } from "react-native";
import type { StatsRow } from "../../utils/friends";

const ITEMS: { key: keyof Omit<StatsRow, "user_id">; label: string }[] = [
  { key: "games_played", label: "GAMES" },
  { key: "wins", label: "WINS" },
  { key: "drinks_taken", label: "DRINKS" },
  { key: "best_win_streak", label: "BEST STREAK" },
];

export function StatsGrid({ stats }: { stats: StatsRow }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
      {ITEMS.map((item) => (
        <View
          key={item.key}
          style={{
            width: "47%",
            backgroundColor: "#ffffff",
            borderWidth: 2,
            borderColor: "#000000",
            borderRadius: 12,
            padding: 10,
          }}
        >
          <Text className="text-black font-black uppercase" style={{ fontSize: 10, letterSpacing: 0.5 }}>
            {item.label}
          </Text>
          <Text className="text-black font-black" style={{ fontSize: 20, marginTop: 2 }}>
            {stats[item.key]}
          </Text>
        </View>
      ))}
    </View>
  );
}
