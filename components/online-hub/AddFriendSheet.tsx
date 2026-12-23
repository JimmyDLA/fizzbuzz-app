import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import {
  canSendFriendRequest,
  relationshipFor,
  searchProfiles,
  type FriendRequestItem,
  type FriendshipRow,
  type OnlineHubClient,
  type SearchHit,
} from "../../utils/friends";
import { InitialAvatar } from "./InitialAvatar";
import { HubSheet, SheetAction } from "./HubSheet";

export function AddFriendSheet({
  visible,
  client,
  selfId,
  friendships,
  incoming,
  outgoing,
  busy,
  error,
  onClose,
  onSend,
  onAccept,
  onDecline,
}: {
  visible: boolean;
  client: OnlineHubClient | null;
  selfId: string;
  friendships: FriendshipRow[];
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSend: (userId: string) => void;
  onAccept: (friendshipId: string) => void;
  onDecline: (friendshipId: string) => void;
}) {
  const hub = useHubTheme();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!visible) {
      setQuery("");
      setHits([]);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !client) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      void searchProfiles(client, selfId, trimmed)
        .then((rows) => {
          if (!active) return;
          setHits(
            rows.map((row) => ({
              userId: row.user_id,
              displayName: row.display_name,
              avatarColor: row.avatar_color,
              relationship: relationshipFor(friendships, selfId, row.user_id),
            })),
          );
        })
        .catch(() => {
          if (active) setHits([]);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, friendships, query, selfId, visible]);

  return (
    <HubSheet visible={visible} title="ADD FRIEND" onClose={onClose}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="SEARCH DISPLAY NAME"
        placeholderTextColor={hub.placeholder}
        autoCapitalize="none"
        accessibilityLabel="Search display name"
        style={{
          borderWidth: 3,
          borderColor: hub.border,
          borderRadius: 14,
          backgroundColor: hub.input,
          minHeight: 48,
          paddingHorizontal: 12,
          fontSize: 15,
          fontWeight: "700",
          color: hub.ink,
        }}
      />
      {error ? (
        <Text className={`${hub.inkClass} font-black uppercase`} style={{ marginTop: 8, fontSize: 12 }}>
          {error}
        </Text>
      ) : null}
      {searching ? (
        <Text className={`${hub.inkClass} font-semibold`} style={{ marginTop: 10 }}>
          Searching…
        </Text>
      ) : null}
      {hits.map((hit) => (
        <View
          key={hit.userId}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginTop: 10,
            minHeight: 44,
          }}
        >
          <InitialAvatar name={hit.displayName} color={hit.avatarColor} size={38} />
          <Text className={`${hub.inkClass} font-black uppercase`} numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
            {hit.displayName}
          </Text>
          {canSendFriendRequest(friendships, selfId, hit.userId) ? (
            <SheetAction label="ADD" disabled={busy} onPress={() => onSend(hit.userId)} />
          ) : (
            <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 11 }}>
              {hit.relationship === "friends"
                ? "FRIENDS"
                : hit.relationship === "incoming"
                  ? "INCOMING"
                  : hit.relationship === "outgoing"
                    ? "PENDING"
                    : "BLOCKED"}
            </Text>
          )}
        </View>
      ))}

      <Text className={`${hub.inkClass} font-black uppercase`} style={{ marginTop: 18, fontSize: 13 }}>
        INCOMING
      </Text>
      {incoming.length === 0 ? (
        <Text className={`${hub.inkClass} font-semibold`} style={{ marginTop: 6, fontSize: 13 }}>
          No incoming requests.
        </Text>
      ) : (
        incoming.map((request) => (
          <View key={request.friendshipId} style={{ marginTop: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <InitialAvatar name={request.displayName} color={request.avatarColor} size={38} />
              <Text className={`${hub.inkClass} font-black uppercase`} numberOfLines={1} style={{ flex: 1 }}>
                {request.displayName}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <SheetAction label="ACCEPT" tone="emerald" disabled={busy} onPress={() => onAccept(request.friendshipId)} />
              </View>
              <View style={{ flex: 1 }}>
                <SheetAction label="DECLINE" tone="rose" disabled={busy} onPress={() => onDecline(request.friendshipId)} />
              </View>
            </View>
          </View>
        ))
      )}

      <Text className={`${hub.inkClass} font-black uppercase`} style={{ marginTop: 18, fontSize: 13 }}>
        OUTGOING
      </Text>
      {outgoing.length === 0 ? (
        <Text className={`${hub.inkClass} font-semibold`} style={{ marginTop: 6, fontSize: 13 }}>
          No outgoing requests.
        </Text>
      ) : (
        outgoing.map((request) => (
          <View
            key={request.friendshipId}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }}
          >
            <InitialAvatar name={request.displayName} color={request.avatarColor} size={38} />
            <Text className={`${hub.inkClass} font-black uppercase`} numberOfLines={1} style={{ flex: 1 }}>
              {request.displayName}
            </Text>
            <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 11 }}>
              PENDING
            </Text>
          </View>
        ))
      )}
    </HubSheet>
  );
}
