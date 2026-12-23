import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useClickSound } from "../../hooks/useClickSound";
import { useHubTheme } from "../../hooks/useHubTheme";
import {
  getFriendsSectionExpanded,
  groupFriends,
  setFriendsSectionExpanded,
  type FriendListItem,
} from "../../utils/friends";
import { HUB_CYAN, HUB_PALE_YELLOW, HUB_YELLOW, HardShadow } from "./chrome";
import { FriendRow, FriendSectionHeader } from "./FriendRow";
import { useState } from "react";

export function FriendsCard({
  friends,
  onAddFriend,
  onOpenFriend,
}: {
  friends: FriendListItem[];
  onAddFriend: () => void;
  onOpenFriend: (friend: FriendListItem) => void;
}) {
  const hub = useHubTheme();
  const playClickSound = useClickSound();
  const grouped = groupFriends(friends);
  const remembered = getFriendsSectionExpanded();
  const [onlineOpen, setOnlineOpen] = useState(remembered.online);
  const [notOnlineOpen, setNotOnlineOpen] = useState(remembered.notOnline);

  const toggle = (section: "online" | "notOnline") => {
    playClickSound();
    if (section === "online") {
      const next = !onlineOpen;
      setOnlineOpen(next);
      setFriendsSectionExpanded("online", next);
      return;
    }
    const next = !notOnlineOpen;
    setNotOnlineOpen(next);
    setFriendsSectionExpanded("notOnline", next);
  };

  return (
    <HardShadow offset={6} radius={24} style={{ flex: 1 }}>
      <View
        style={{
          flex: 1,
          backgroundColor: hub.surface,
          borderWidth: 3,
          borderColor: hub.border,
          borderRadius: 24,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            backgroundColor: HUB_CYAN,
            borderBottomWidth: 3,
            borderColor: hub.border,
            paddingHorizontal: 14,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text className="text-black font-black uppercase" style={{ fontSize: 16, letterSpacing: 0.8 }}>
            FRIENDS
          </Text>
          <View
            style={{
              backgroundColor: hub.whiteFill,
              borderWidth: 2,
              borderColor: hub.border,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <Text className={`${hub.isDark ? hub.inkClass : "text-black"} font-black uppercase`} style={{ fontSize: 11 }}>
              {friends.length} TOTAL
            </Text>
          </View>
        </View>

        {friends.length === 0 ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}>
            <View style={{ width: 88, height: 88, marginBottom: 14 }}>
              <View
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: 44,
                  backgroundColor: HUB_PALE_YELLOW,
                  borderWidth: 3,
                  borderColor: hub.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="people" size={40} color="#000000" />
              </View>
              <View
                style={{
                  position: "absolute",
                  right: -2,
                  bottom: -2,
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  backgroundColor: "#34d399",
                  borderWidth: 2,
                  borderColor: hub.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text className="text-black font-black" style={{ fontSize: 16 }}>
                  +
                </Text>
              </View>
            </View>
            <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 18, letterSpacing: 0.6 }}>
              NO FRIENDS YET
            </Text>
            <Text
              className={`${hub.inkClass} font-semibold text-center`}
              style={{ fontSize: 13, marginTop: 8, marginBottom: 16, opacity: 0.85 }}
            >
              {"Add friends to see who's online, or jump straight into Matchmake!"}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Add friend"
              activeOpacity={0.85}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                playClickSound();
                onAddFriend();
              }}
              style={{
                backgroundColor: HUB_YELLOW,
                borderWidth: 3,
                borderColor: hub.border,
                borderRadius: 16,
                paddingHorizontal: 16,
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="text-black font-black uppercase" style={{ fontSize: 14 }}>
                + ADD FRIEND
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
            <FriendSectionHeader
              title="ONLINE"
              count={grouped.online.length}
              expanded={onlineOpen}
              bandColor={hub.sectionOnline}
              onToggle={() => toggle("online")}
            />
            {onlineOpen
              ? grouped.online.map((friend) => (
                  <FriendRow key={friend.userId} friend={friend} onPress={() => onOpenFriend(friend)} />
                ))
              : null}
            <FriendSectionHeader
              title="NOT ONLINE"
              count={grouped.notOnline.length}
              expanded={notOnlineOpen}
              bandColor={hub.sectionOffline}
              onToggle={() => toggle("notOnline")}
            />
            {notOnlineOpen
              ? grouped.notOnline.map((friend) => (
                  <FriendRow key={friend.userId} friend={friend} onPress={() => onOpenFriend(friend)} />
                ))
              : null}
          </ScrollView>
        )}
      </View>
    </HardShadow>
  );
}
