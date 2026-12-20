import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { getSupabaseClient, isSupabaseConfigured, readSupabaseConfig } from "../lib/supabase";
import { authSession } from "../store/authSession";
import {
  acceptFriendRequest,
  applyPresenceToFriends,
  avatarColorFor,
  buildFriendList,
  buildRequestList,
  deleteFriendship,
  fallbackDisplayName,
  hubClientOrNull,
  loadFriendships,
  loadOwnProfile,
  loadProfilesByIds,
  loadStats,
  sendFriendRequest,
  statsOrEmpty,
  updateOwnPresence,
  type FriendListItem,
  type FriendRequestItem,
  type FriendshipRow,
  type ProfileRow,
  type StatsRow,
} from "../utils/friends";
import { saveOwnDisplayName } from "../utils/displayName";
import {
  checkOnlineHubConnection,
  subscribeOnlineHubPresence,
  type PresenceStatus,
} from "../utils/onlinePresence";

export function useOnlineHub() {
  const session = useSyncExternalStore(authSession.subscribe, authSession.getSnapshot, authSession.getSnapshot);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [stats, setStats] = useState<StatsRow | null>(null);
  const [friendships, setFriendships] = useState<FriendshipRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [realtime, setRealtime] = useState<Record<string, PresenceStatus>>({});
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const userId = session?.user.id ?? null;
  const email = session?.user.email ?? null;

  const refresh = useCallback(async () => {
    if (!userId) return;
    const client = hubClientOrNull();
    if (!client) {
      setProfile({
        user_id: userId,
        display_name: fallbackDisplayName(email),
        avatar_color: avatarColorFor(userId),
        status: "online",
        display_name_confirmed: true,
        display_name_updated_at: null,
      });
      setStats(statsOrEmpty(null, userId));
      setFriendships([]);
      setProfiles([]);
      return;
    }
    const own = await loadOwnProfile(client, userId, email);
    const nextFriendships = await loadFriendships(client, userId);
    const ids = Array.from(
      new Set(
        nextFriendships.flatMap((row) => [row.requester_id, row.addressee_id]).filter((id) => id !== userId),
      ),
    );
    const nextProfiles = await loadProfilesByIds(client, ids);
    const nextStats = await loadStats(client, userId);
    setProfile(own);
    setFriendships(nextFriendships);
    setProfiles(nextProfiles);
    setStats(nextStats);
    try {
      await updateOwnPresence(client, userId, "online");
    } catch {
      // Presence still works from Realtime if the profile write is denied.
    }
  }, [email, userId]);

  useEffect(() => {
    let active = true;
    void authSession.hydrate().then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void refresh().catch((caught: unknown) => {
      if (!active) return;
      setError(caught instanceof Error ? caught.message : "Could not load the online hub.");
    });
    return () => {
      active = false;
    };
  }, [refresh, userId]);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    let handle: { stop(): Promise<void> } | null = null;
    try {
      handle = subscribeOnlineHubPresence({
        client: getSupabaseClient(),
        userId,
        onSync(presence, connected) {
          setRealtime(presence);
          setRealtimeConnected(connected);
        },
      });
    } catch {
      setRealtimeConnected(false);
    }
    return () => {
      void handle?.stop();
      const client = hubClientOrNull();
      if (client) void updateOwnPresence(client, userId, "offline").catch(() => undefined);
    };
  }, [userId]);

  useEffect(() => {
    let active = true;
    const probe = async () => {
      const config = readSupabaseConfig();
      const connected = await checkOnlineHubConnection({
        url: config?.url ?? null,
        onlineHint: typeof navigator !== "undefined" && "onLine" in navigator ? navigator.onLine : null,
      });
      if (active) setOnline(connected);
    };
    void probe();
    const interval = setInterval(() => {
      void probe();
    }, 15000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void probe();
    });
    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  const dbStatus = useMemo(() => {
    const next: Record<string, string> = {};
    for (const row of profiles) next[row.user_id] = row.status;
    return next;
  }, [profiles]);

  const friends: FriendListItem[] = useMemo(() => {
    if (!userId) return [];
    return applyPresenceToFriends(buildFriendList(userId, friendships, profiles), {
      realtimeConnected,
      realtime,
      dbStatus,
    });
  }, [dbStatus, friendships, profiles, realtime, realtimeConnected, userId]);

  const requests = useMemo(() => {
    if (!userId) return { incoming: [] as FriendRequestItem[], outgoing: [] as FriendRequestItem[] };
    return buildRequestList(userId, friendships, profiles);
  }, [friendships, profiles, userId]);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
      await refresh();
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return {
    ready,
    session,
    online,
    profile,
    stats,
    friends,
    friendships,
    incoming: requests.incoming,
    outgoing: requests.outgoing,
    error,
    busy,
    client: hubClientOrNull(),
    refresh,
    sendRequest: (addresseeId: string) =>
      run(async () => {
        const client = hubClientOrNull();
        if (!client || !userId) throw new Error("Sign in to add friends.");
        await sendFriendRequest(client, userId, addresseeId);
      }),
    acceptRequest: (friendshipId: string) =>
      run(async () => {
        const client = hubClientOrNull();
        if (!client) throw new Error("Sign in to add friends.");
        await acceptFriendRequest(client, friendshipId);
      }),
    declineRequest: (friendshipId: string) =>
      run(async () => {
        const client = hubClientOrNull();
        if (!client) throw new Error("Sign in to add friends.");
        await deleteFriendship(client, friendshipId);
      }),
    removeFriend: (friendshipId: string) =>
      run(async () => {
        const client = hubClientOrNull();
        if (!client) throw new Error("Sign in to manage friends.");
        await deleteFriendship(client, friendshipId);
      }),
    loadFriendStats: async (friendId: string) => {
      const client = hubClientOrNull();
      if (!client) return statsOrEmpty(null, friendId);
      return loadStats(client, friendId);
    },
    saveDisplayName: async (displayName: string) => {
      const client = hubClientOrNull();
      if (!client || !userId) throw new Error("Sign in to save a display name.");
      const saved = await saveOwnDisplayName(client, userId, displayName);
      setProfile((current) => ({
        ...(current ?? saved),
        ...saved,
        display_name: saved.display_name,
        display_name_confirmed: true,
        display_name_updated_at: saved.display_name_updated_at ?? new Date().toISOString(),
      }));
      return saved;
    },
    signOut: () => authSession.signOut(),
  };
}
