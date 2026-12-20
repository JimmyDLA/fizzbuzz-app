import { Text, View } from "react-native";
import { displayInitial } from "../../utils/friends";
import { HardShadow, HUB_CYAN, HUB_EMERALD, HUB_YELLOW } from "./chrome";

const NOT_READY_FILL = "#fde047";
const OTHER_AVATAR = "#f9a8d4";

export function MatchmakingPlayerCard({
  name,
  isMe,
  isReady,
}: {
  name: string;
  isMe: boolean;
  isReady: boolean;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <HardShadow offset={4} radius={20}>
        <View
          accessibilityLabel={`${name}${isMe ? ", you" : ""}, ${isReady ? "Ready" : "Not ready"}`}
          style={{
            minHeight: 62,
            borderRadius: 20,
            borderWidth: 3,
            borderColor: "#000000",
            backgroundColor: isMe ? HUB_CYAN : "#ffffff",
            paddingHorizontal: 12,
            paddingVertical: 8,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              borderWidth: 2,
              borderColor: "#000000",
              backgroundColor: isMe ? HUB_YELLOW : OTHER_AVATAR,
              alignItems: "center",
              justifyContent: "center",
              marginRight: 12,
            }}
          >
            <Text className="text-black font-black" style={{ fontSize: 22 }}>
              {displayInitial(name)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center" }}>
            <Text
              className="text-black font-black uppercase"
              numberOfLines={1}
              style={{ fontSize: 20, flexShrink: 1, letterSpacing: 0.4 }}
            >
              {name}
            </Text>
            {isMe ? (
              <View
                style={{
                  marginLeft: 8,
                  backgroundColor: "#000000",
                  borderRadius: 7,
                  paddingHorizontal: 6,
                  paddingVertical: 3,
                }}
              >
                <Text className="font-black uppercase" style={{ color: HUB_YELLOW, fontSize: 10, letterSpacing: 0.6 }}>
                  YOU
                </Text>
              </View>
            ) : null}
          </View>
          <View
            style={{
              marginLeft: 8,
              height: 28,
              paddingHorizontal: 8,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: "#000000",
              backgroundColor: isReady ? HUB_EMERALD : NOT_READY_FILL,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Text className="text-black font-black" style={{ fontSize: 11 }}>
              {isReady ? "✓" : "○"}
            </Text>
            <Text className="text-black font-black uppercase" style={{ fontSize: 10, letterSpacing: 0.5 }}>
              {isReady ? "READY" : "NOT READY"}
            </Text>
          </View>
        </View>
      </HardShadow>
    </View>
  );
}
