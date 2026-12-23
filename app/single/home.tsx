import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddFriendSheet } from "../../components/online-hub/AddFriendSheet";
import { DisplayNameOnboardingModal } from "../../components/online-hub/DisplayNameOnboardingModal";
import { FriendDetailSheet } from "../../components/online-hub/FriendDetailSheet";
import { FriendsCard } from "../../components/online-hub/FriendsCard";
import { HubBackdrop } from "../../components/online-hub/HubBackdrop";
import { HubTopBar } from "../../components/online-hub/HubTopBar";
import { LowCountPrompt } from "../../components/online-hub/LowCountPrompt";
import { MatchmakeButton } from "../../components/online-hub/MatchmakeButton";
import { OnlinePlayerCount } from "../../components/online-hub/OnlinePlayerCount";
import { PlayerCard } from "../../components/online-hub/PlayerCard";
import { ProfileSheet } from "../../components/online-hub/ProfileSheet";
import { avatarColorFor, fallbackDisplayName, statsOrEmpty, type FriendListItem, type StatsRow } from "../../utils/friends";
import { needsDisplayNameOnboarding } from "../../utils/displayName";
import { MODE_SELECT_ROUTE, MULTIPLAYER_ROUTE } from "../../utils/modeSelect";
import { SINGLE_PRACTICE_ROUTE } from "../../utils/onlineEdgeCases";
import { postSignInRedirectGate } from "../../utils/postSignInNavigation";
import { useHubTheme } from "../../hooks/useHubTheme";
import { claimMatchmakeNavigation, releaseMatchmakeNavigation } from "../../utils/matchmakeNavigation";
import { useScreenBack } from "../../hooks/useScreenBack";
import { exitReplace } from "../../utils/screenTransitions";
import { useOnlineHub } from "../../hooks/useOnlineHub";
import { useOnlinePresence } from "../../hooks/useOnlinePresence";

export default function SinglePlayerHomeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ rename?: string }>();
  const onBack = useScreenBack(MODE_SELECT_ROUTE, "replace");
  const hub = useOnlineHub();
  const presence = useOnlinePresence();
  const theme = useHubTheme();
  const [addOpen, setAddOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [autoEditName, setAutoEditName] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<FriendListItem | null>(null);
  const [friendStats, setFriendStats] = useState<StatsRow | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    postSignInRedirectGate.reset();
  }, []);

  useFocusEffect(
    useCallback(() => {
      releaseMatchmakeNavigation();
    }, []),
  );

  const openMatchmaking = () => {
    if (!claimMatchmakeNavigation()) return;
    router.push("/single/matchmaking" as never);
  };

  useEffect(() => {
    if (!hub.ready) return;
    if (!hub.session) exitReplace(router, "/single");
  }, [hub.ready, hub.session, router]);

  useEffect(() => {
    if (params.rename !== "1") return;
    if (!hub.profile) return;
    if (needsDisplayNameOnboarding(hub.profile)) {
      router.setParams({ rename: "" });
      return;
    }
    setProfileOpen(true);
    setAutoEditName(true);
    router.setParams({ rename: "" });
  }, [hub.profile, params.rename, router]);

  useEffect(() => {
    if (!selectedFriend) {
      setFriendStats(null);
      return;
    }
    let active = true;
    void hub.loadFriendStats(selectedFriend.userId).then((stats) => {
      if (active) setFriendStats(stats);
    });
    return () => {
      active = false;
    };
    // loadFriendStats is recreated each render; the selected friend id gates the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFriend?.userId]);

  if (!hub.session) {
    return <View className={`flex-1 ${theme.chrome.backgroundClass}`} />;
  }

  const displayName = hub.profile?.display_name ?? fallbackDisplayName(hub.session.user.email);
  const avatarColor = avatarColorFor(hub.session.user.id, hub.profile?.avatar_color);
  const stats = hub.stats ?? statsOrEmpty(null, hub.session.user.id);
  const showOnboarding = Boolean(hub.client && hub.profile && needsDisplayNameOnboarding(hub.profile));

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const next = await hub.signOut();
    postSignInRedirectGate.reset();
    exitReplace(router, next);
  };

  const saveDisplayName = async (nextName: string) => {
    setSavingName(true);
    try {
      await hub.saveDisplayName(nextName);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <HubBackdrop>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16, overflow: "visible" }} edges={["top", "bottom"]}>
        <HubTopBar onBack={onBack} />
        <PlayerCard
          displayName={displayName}
          onAddFriend={() => setAddOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />
        <MatchmakeButton online={hub.online} onPress={openMatchmaking} />
        <OnlinePlayerCount view={presence.view} />
        <LowCountPrompt
          visible={presence.view.showLowCountPrompt}
          onPartyMode={() => router.push(MULTIPLAYER_ROUTE as never)}
          onPractice={() => router.push(SINGLE_PRACTICE_ROUTE as never)}
        />
        <FriendsCard
          friends={hub.friends}
          onAddFriend={() => setAddOpen(true)}
          onOpenFriend={(friend) => setSelectedFriend(friend)}
        />
      </SafeAreaView>

      <AddFriendSheet
        visible={addOpen}
        client={hub.client}
        selfId={hub.session.user.id}
        friendships={hub.friendships}
        incoming={hub.incoming}
        outgoing={hub.outgoing}
        busy={hub.busy}
        error={hub.error}
        onClose={() => setAddOpen(false)}
        onSend={(userId) => {
          void hub.sendRequest(userId);
        }}
        onAccept={(friendshipId) => {
          void hub.acceptRequest(friendshipId);
        }}
        onDecline={(friendshipId) => {
          void hub.declineRequest(friendshipId);
        }}
      />
      <ProfileSheet
        visible={profileOpen}
        displayName={displayName}
        displayNameUpdatedAt={hub.profile?.display_name_updated_at}
        displayNameConfirmed={hub.profile?.display_name_confirmed}
        autoEditName={autoEditName}
        avatarColor={avatarColor}
        stats={stats}
        busy={signingOut || savingName}
        onClose={() => {
          setProfileOpen(false);
          setAutoEditName(false);
        }}
        onSignOut={() => {
          void signOut();
        }}
        onSaveDisplayName={saveDisplayName}
      />
      <FriendDetailSheet
        visible={selectedFriend != null}
        friend={selectedFriend}
        stats={friendStats}
        busy={hub.busy}
        onClose={() => setSelectedFriend(null)}
        onRemove={() => {
          if (!selectedFriend) return;
          void hub.removeFriend(selectedFriend.friendshipId).then(() => setSelectedFriend(null));
        }}
      />
      <DisplayNameOnboardingModal
        visible={showOnboarding}
        initialName={hub.profile?.display_name ?? ""}
        busy={savingName}
        onSave={saveDisplayName}
      />
    </HubBackdrop>
  );
}
