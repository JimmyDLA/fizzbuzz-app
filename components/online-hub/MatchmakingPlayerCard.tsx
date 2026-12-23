import { ReactNode } from "react";
import { Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { displayInitial } from "../../utils/friends";
import { HardShadow, HUB_CYAN, HUB_EMERALD, HUB_YELLOW } from "./chrome";

const NOT_READY_FILL = "#fde047";
const OTHER_AVATAR = "#f9a8d4";

export function MatchmakingPlayerCard({
  name,
  isMe,
  isReady,
  deadlineLabel,
  deadlineUrgent,
  actions,
}: {
  name: string;
  isMe: boolean;
  isReady: boolean;
  deadlineLabel?: string | null;
  deadlineUrgent?: boolean;
  actions?: ReactNode;
}) {
  const hub = useHubTheme();
  const timerCopy = deadlineLabel ? `, ${deadlineLabel} left to ready` : "";
  const nameClass = isMe ? "text-black" : hub.inkClass;
  return (
    <View style={{ marginBottom: 12 }}>
      <HardShadow offset={4} radius={20}>
        <View
          accessibilityLabel={`${name}${isMe ? ", you" : ""}, ${isReady ? "Ready" : "Not ready"}${timerCopy}`}
          style={{
            minHeight: 62,
            borderRadius: 20,
            borderWidth: 3,
            borderColor: hub.border,
            backgroundColor: isMe ? HUB_CYAN : hub.surface,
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
              borderColor: hub.border,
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
              className={`${nameClass} font-black uppercase`}
              numberOfLines={1}
              style={{ fontSize: 20, flexShrink: 1, letterSpacing: 0.4 }}
            >
              {name}
            </Text>
            {isMe ? (
              <View
                style={{
                  marginLeft: 8,
                  backgroundColor: hub.isDark ? "#27272a" : "#000000",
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
          {actions ? <View style={{ marginLeft: 8 }}>{actions}</View> : null}
          <View style={{ marginLeft: 8, alignItems: "flex-end", gap: 4 }}>
            <View
              style={{
                height: 28,
                paddingHorizontal: 8,
                borderRadius: 14,
                borderWidth: 2,
                borderColor: hub.border,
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
            {deadlineLabel ? (
              <View
                style={{
                  minWidth: 44,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 10,
                  borderWidth: 2,
                  borderColor: hub.border,
                  backgroundColor: deadlineUrgent ? "#fb7185" : hub.whiteFill,
                  alignItems: "center",
                }}
              >
                <Text
                  className="font-black uppercase"
                  style={{
                    fontSize: isMe ? 13 : 11,
                    color: deadlineUrgent ? "#000000" : hub.whiteInk,
                    letterSpacing: 0.4,
                  }}
                >
                  {deadlineLabel}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </HardShadow>
    </View>
  );
}
