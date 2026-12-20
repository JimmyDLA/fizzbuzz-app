/**
 * Friends list grouping, friendship state, and Supabase reads/writes for the
 * Single Player online hub. Display names are not unique.
 */

import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import {
  friendRowAccessibilityLabel,
  isListedOnline,
  mergePresenceStatus,
  normalizePresenceStatus,
  onlineGroupRank,
  type PresenceStatus,
} from "./onlinePresence";

export const FRIENDSHIP_STATUSES = ["pending", "accepted", "blocked"] as const;
export type FriendshipStatus = (typeof FRIENDSHIP_STATUSES)[number];

export type ProfileRow = {
  user_id: string;
  display_name: string;
  avatar_color: string;
  status: PresenceStatus;
  display_name_confirmed?: boolean | null;
  display_name_updated_at?: string | null;
};

const PROFILE_SELECT_COLUMNS = "user_id, display_name, avatar_color, status";
const PROFILE_SELECT_COLUMNS_WITH_NAME_META =
  "user_id, display_name, avatar_color, status, display_name_confirmed, display_name_updated_at";

export type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
};

export type StatsRow = {
  user_id: string;
  games_played: number;
  wins: number;
  drinks_taken: number;
  best_win_streak: number;
};

export type FriendListItem = {
  userId: string;
  displayName: string;
  avatarColor: string;
  status: PresenceStatus;
  friendshipId: string;
};

export type FriendRequestItem = {
  friendshipId: string;
  userId: string;
  displayName: string;
  avatarColor: string;
  direction: "incoming" | "outgoing";
};

export type GroupedFriends = {
  online: FriendListItem[];
  notOnline: FriendListItem[];
};

export type SearchHit = {
  userId: string;
  displayName: string;
  avatarColor: string;
  relationship: "none" | "friends" | "incoming" | "outgoing" | "blocked";
};

export const EMPTY_STATS: Omit<StatsRow, "user_id"> = {
  games_played: 0,
  wins: 0,
  drinks_taken: 0,
  best_win_streak: 0,
};

export const DEFAULT_AVATAR_COLOR = "#FACC15";
export const FALLBACK_DISPLAY_NAME = "PLAYER";

const AVATAR_PALETTE = ["#FACC15", "#67E8F9", "#34D399", "#FDA4AF", "#FCD34D", "#C4B5FD", "#FDBA74"];

let onlineSectionExpanded = true;
let notOnlineSectionExpanded = true;

export function getFriendsSectionExpanded(): { online: boolean; notOnline: boolean } {
  return { online: onlineSectionExpanded, notOnline: notOnlineSectionExpanded };
}

export function setFriendsSectionExpanded(section: "online" | "notOnline", expanded: boolean): void {
  if (section === "online") onlineSectionExpanded = expanded;
  else notOnlineSectionExpanded = expanded;
}

export function resetFriendsSectionExpandedForTests(): void {
  onlineSectionExpanded = true;
  notOnlineSectionExpanded = true;
}

export function isFriendshipStatus(value: unknown): value is FriendshipStatus {
  return typeof value === "string" && (FRIENDSHIP_STATUSES as readonly string[]).includes(value);
}

export function displayInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0]!.toUpperCase() : "?";
}

export function fallbackDisplayName(email: string | null | undefined): string {
  const local = email?.split("@")[0]?.trim() ?? "";
  const cleaned = local.replace(/[^A-Za-z0-9 _-]/g, "").trim();
  if (!cleaned) return FALLBACK_DISPLAY_NAME;
  return cleaned.slice(0, 32);
}

export function avatarColorFor(userId: string, stored?: string | null): string {
  if (stored && /^#[0-9A-Fa-f]{6}$/.test(stored)) return stored;
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length] ?? DEFAULT_AVATAR_COLOR;
}

export function compareDisplayNames(left: string, right: string): number {
  return left.localeCompare(right, undefined, { sensitivity: "base" });
}

export function otherFriendId(row: FriendshipRow, selfId: string): string | null {
  if (row.requester_id === selfId) return row.addressee_id;
  if (row.addressee_id === selfId) return row.requester_id;
  return null;
}

export function acceptedFriendships(rows: FriendshipRow[], selfId: string): FriendshipRow[] {
  return rows.filter((row) => row.status === "accepted" && otherFriendId(row, selfId));
}

export function incomingPendingRequests(rows: FriendshipRow[], selfId: string): FriendshipRow[] {
  return rows.filter((row) => row.status === "pending" && row.addressee_id === selfId);
}

export function outgoingPendingRequests(rows: FriendshipRow[], selfId: string): FriendshipRow[] {
  return rows.filter((row) => row.status === "pending" && row.requester_id === selfId);
}

export function blockedFriendships(rows: FriendshipRow[], selfId: string): FriendshipRow[] {
  return rows.filter((row) => row.status === "blocked" && otherFriendId(row, selfId));
}

export function friendshipBetween(
  rows: FriendshipRow[],
  selfId: string,
  otherId: string,
): FriendshipRow | null {
  return (
    rows.find((row) => {
      const other = otherFriendId(row, selfId);
      return other === otherId;
    }) ?? null
  );
}

export function relationshipFor(
  rows: FriendshipRow[],
  selfId: string,
  otherId: string,
): SearchHit["relationship"] {
  if (selfId === otherId) return "blocked";
  const row = friendshipBetween(rows, selfId, otherId);
  if (!row) return "none";
  if (row.status === "accepted") return "friends";
  if (row.status === "blocked") return "blocked";
  return row.addressee_id === selfId ? "incoming" : "outgoing";
}

export function canSendFriendRequest(rows: FriendshipRow[], selfId: string, otherId: string): boolean {
  if (!selfId || !otherId || selfId === otherId) return false;
  return relationshipFor(rows, selfId, otherId) === "none";
}

export function canAcceptFriendRequest(row: FriendshipRow, selfId: string): boolean {
  return row.status === "pending" && row.addressee_id === selfId;
}

export function canDeclineFriendRequest(row: FriendshipRow, selfId: string): boolean {
  return row.status === "pending" && (row.addressee_id === selfId || row.requester_id === selfId);
}

export function canRemoveFriend(row: FriendshipRow, selfId: string): boolean {
  return row.status === "accepted" && otherFriendId(row, selfId) != null;
}

export function sanitizeFriendSearch(query: string): string {
  return query.trim().replace(/[%_]/g, "");
}

export function friendSearchPattern(query: string): string | null {
  const sanitized = sanitizeFriendSearch(query);
  if (!sanitized) return null;
  return `%${sanitized}%`;
}

function sortByName(left: FriendListItem, right: FriendListItem): number {
  const byName = compareDisplayNames(left.displayName, right.displayName);
  if (byName !== 0) return byName;
  return left.userId.localeCompare(right.userId);
}

export function groupFriends(friends: FriendListItem[]): GroupedFriends {
  const online = friends
    .filter((friend) => isListedOnline(friend.status))
    .sort((left, right) => {
      const rank = onlineGroupRank(left.status) - onlineGroupRank(right.status);
      if (rank !== 0) return rank;
      return sortByName(left, right);
    });
  const notOnline = friends.filter((friend) => !isListedOnline(friend.status)).sort(sortByName);
  return { online, notOnline };
}

export function applyPresenceToFriends(
  friends: FriendListItem[],
  options: {
    realtimeConnected: boolean;
    realtime: Record<string, PresenceStatus>;
    dbStatus: Record<string, string | null | undefined>;
  },
): FriendListItem[] {
  return friends.map((friend) => ({
    ...friend,
    status: mergePresenceStatus({
      realtimeConnected: options.realtimeConnected,
      realtimeStatus: options.realtime[friend.userId],
      dbStatus: options.dbStatus[friend.userId] ?? friend.status,
    }),
  }));
}

export function withFriendAccessibility(friend: FriendListItem): FriendListItem & { accessibilityLabel: string } {
  return {
    ...friend,
    accessibilityLabel: friendRowAccessibilityLabel(friend.displayName, friend.status),
  };
}

export function parseProfileRow(value: unknown): ProfileRow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.user_id !== "string" || typeof row.display_name !== "string") return null;
  return {
    user_id: row.user_id,
    display_name: row.display_name,
    avatar_color: typeof row.avatar_color === "string" ? row.avatar_color : DEFAULT_AVATAR_COLOR,
    status: normalizePresenceStatus(row.status),
    display_name_confirmed: typeof row.display_name_confirmed === "boolean" ? row.display_name_confirmed : null,
    display_name_updated_at: typeof row.display_name_updated_at === "string" ? row.display_name_updated_at : null,
  };
}

function isMissingNameMetaColumn(error: QueryError): boolean {
  const message = error?.message?.toLowerCase() ?? "";
  return message.includes("display_name_confirmed") || message.includes("display_name_updated_at");
}

export function parseFriendshipRow(value: unknown): FriendshipRow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    typeof row.requester_id !== "string" ||
    typeof row.addressee_id !== "string" ||
    !isFriendshipStatus(row.status)
  ) {
    return null;
  }
  return {
    id: row.id,
    requester_id: row.requester_id,
    addressee_id: row.addressee_id,
    status: row.status,
  };
}

export function parseStatsRow(value: unknown): StatsRow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.user_id !== "string") return null;
  const numberOrZero = (input: unknown) => (typeof input === "number" && Number.isFinite(input) ? input : 0);
  return {
    user_id: row.user_id,
    games_played: numberOrZero(row.games_played),
    wins: numberOrZero(row.wins),
    drinks_taken: numberOrZero(row.drinks_taken),
    best_win_streak: numberOrZero(row.best_win_streak),
  };
}

export function statsOrEmpty(row: StatsRow | null | undefined, userId: string): StatsRow {
  return row ?? { user_id: userId, ...EMPTY_STATS };
}

type QueryError = { message?: string } | null;

export type OnlineHubClient = {
  from(table: string): {
    select(columns: string): OnlineHubFilter;
    insert(values: Record<string, unknown> | Record<string, unknown>[]): OnlineHubFilter;
    update(values: Record<string, unknown>): OnlineHubFilter;
    delete(): OnlineHubFilter;
  };
};

export type OnlineHubFilter = {
  select(columns?: string): OnlineHubFilter;
  eq(column: string, value: string): OnlineHubFilter;
  neq(column: string, value: string): OnlineHubFilter;
  in(column: string, values: string[]): OnlineHubFilter;
  or(filters: string): OnlineHubFilter;
  ilike(column: string, pattern: string): OnlineHubFilter;
  limit(count: number): OnlineHubFilter;
  maybeSingle(): Promise<{ data: unknown; error: QueryError }>;
  then: Promise<{ data: unknown; error: QueryError }>["then"];
};

function asRows(data: unknown): unknown[] {
  return Array.isArray(data) ? data : [];
}

function throwIfError(error: QueryError, fallback: string): void {
  if (error) throw new Error(error.message || fallback);
}

export function getOnlineHubClient(): OnlineHubClient {
  return getSupabaseClient() as unknown as OnlineHubClient;
}

export async function loadOwnProfile(
  client: OnlineHubClient,
  userId: string,
  email?: string | null,
): Promise<ProfileRow> {
  let existing = await client
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS_WITH_NAME_META)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing.error && isMissingNameMetaColumn(existing.error)) {
    existing = await client.from("profiles").select(PROFILE_SELECT_COLUMNS).eq("user_id", userId).maybeSingle();
  }
  throwIfError(existing.error, "Could not load profile.");
  const parsed = parseProfileRow(existing.data);
  if (parsed) return parsed;

  const displayName = fallbackDisplayName(email);
  const insertValues = {
    user_id: userId,
    display_name: displayName,
    avatar_color: DEFAULT_AVATAR_COLOR,
    status: "online",
    display_name_confirmed: false,
  };
  let inserted = await client
    .from("profiles")
    .insert(insertValues)
    .select(PROFILE_SELECT_COLUMNS_WITH_NAME_META)
    .maybeSingle();
  if (inserted.error && isMissingNameMetaColumn(inserted.error)) {
    inserted = await client
      .from("profiles")
      .insert({
        user_id: userId,
        display_name: displayName,
        avatar_color: DEFAULT_AVATAR_COLOR,
        status: "online",
      })
      .select(PROFILE_SELECT_COLUMNS)
      .maybeSingle();
  }
  throwIfError(inserted.error, "Could not create profile.");
  return (
    parseProfileRow(inserted.data) ?? {
      user_id: userId,
      display_name: displayName,
      avatar_color: DEFAULT_AVATAR_COLOR,
      status: "online",
      display_name_confirmed: false,
      display_name_updated_at: null,
    }
  );
}

export async function loadFriendships(client: OnlineHubClient, userId: string): Promise<FriendshipRow[]> {
  const result = await client
    .from("friendships")
    .select("id, requester_id, addressee_id, status")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .in("status", ["pending", "accepted", "blocked"]);
  throwIfError(result.error, "Could not load friendships.");
  return asRows(result.data).map(parseFriendshipRow).filter((row): row is FriendshipRow => row != null);
}

export async function loadProfilesByIds(client: OnlineHubClient, userIds: string[]): Promise<ProfileRow[]> {
  if (userIds.length === 0) return [];
  const result = await client
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS)
    .in("user_id", userIds);
  throwIfError(result.error, "Could not load friend profiles.");
  return asRows(result.data).map(parseProfileRow).filter((row): row is ProfileRow => row != null);
}

export async function loadStats(client: OnlineHubClient, userId: string): Promise<StatsRow> {
  const result = await client
    .from("stats")
    .select("user_id, games_played, wins, drinks_taken, best_win_streak")
    .eq("user_id", userId)
    .maybeSingle();
  throwIfError(result.error, "Could not load stats.");
  return statsOrEmpty(parseStatsRow(result.data), userId);
}

export async function searchProfiles(
  client: OnlineHubClient,
  selfId: string,
  query: string,
): Promise<ProfileRow[]> {
  const pattern = friendSearchPattern(query);
  if (!pattern) return [];
  const result = await client
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS)
    .ilike("display_name", pattern)
    .neq("user_id", selfId)
    .limit(20);
  throwIfError(result.error, "Could not search players.");
  return asRows(result.data).map(parseProfileRow).filter((row): row is ProfileRow => row != null);
}

export async function sendFriendRequest(
  client: OnlineHubClient,
  selfId: string,
  addresseeId: string,
): Promise<void> {
  const result = await client.from("friendships").insert({
    requester_id: selfId,
    addressee_id: addresseeId,
    status: "pending",
  });
  throwIfError(result.error, "Could not send friend request.");
}

export async function acceptFriendRequest(client: OnlineHubClient, friendshipId: string): Promise<void> {
  const result = await client.from("friendships").update({ status: "accepted" }).eq("id", friendshipId);
  throwIfError(result.error, "Could not accept friend request.");
}

export async function deleteFriendship(client: OnlineHubClient, friendshipId: string): Promise<void> {
  const result = await client.from("friendships").delete().eq("id", friendshipId);
  throwIfError(result.error, "Could not update friendship.");
}

export async function updateOwnPresence(
  client: OnlineHubClient,
  userId: string,
  status: PresenceStatus,
): Promise<void> {
  const result = await client
    .from("profiles")
    .update({ status, last_seen_at: new Date().toISOString() })
    .eq("user_id", userId);
  throwIfError(result.error, "Could not update presence.");
}

export function buildFriendList(
  selfId: string,
  friendships: FriendshipRow[],
  profiles: ProfileRow[],
): FriendListItem[] {
  const profileById = new Map(profiles.map((profile) => [profile.user_id, profile]));
  return acceptedFriendships(friendships, selfId).flatMap((row) => {
    const friendId = otherFriendId(row, selfId);
    if (!friendId) return [];
    const profile = profileById.get(friendId);
    return [
      {
        userId: friendId,
        displayName: profile?.display_name ?? FALLBACK_DISPLAY_NAME,
        avatarColor: avatarColorFor(friendId, profile?.avatar_color),
        status: profile?.status ?? "offline",
        friendshipId: row.id,
      },
    ];
  });
}

export function buildRequestList(
  selfId: string,
  friendships: FriendshipRow[],
  profiles: ProfileRow[],
): { incoming: FriendRequestItem[]; outgoing: FriendRequestItem[] } {
  const profileById = new Map(profiles.map((profile) => [profile.user_id, profile]));
  const toItem = (row: FriendshipRow, direction: FriendRequestItem["direction"]): FriendRequestItem | null => {
    const userId = otherFriendId(row, selfId);
    if (!userId) return null;
    const profile = profileById.get(userId);
    return {
      friendshipId: row.id,
      userId,
      displayName: profile?.display_name ?? FALLBACK_DISPLAY_NAME,
      avatarColor: avatarColorFor(userId, profile?.avatar_color),
      direction,
    };
  };
  return {
    incoming: incomingPendingRequests(friendships, selfId)
      .map((row) => toItem(row, "incoming"))
      .filter((item): item is FriendRequestItem => item != null),
    outgoing: outgoingPendingRequests(friendships, selfId)
      .map((row) => toItem(row, "outgoing"))
      .filter((item): item is FriendRequestItem => item != null),
  };
}

export function hubClientOrNull(): OnlineHubClient | null {
  if (!isSupabaseConfigured()) return null;
  try {
    return getOnlineHubClient();
  } catch {
    return null;
  }
}
