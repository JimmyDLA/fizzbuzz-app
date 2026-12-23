import {
  acceptFriendRequest,
  applyPresenceToFriends,
  avatarColorFor,
  buildFriendList,
  buildRequestList,
  canAcceptFriendRequest,
  canDeclineFriendRequest,
  canRemoveFriend,
  canSendFriendRequest,
  deleteFriendship,
  displayInitial,
  fallbackDisplayName,
  friendSearchPattern,
  friendshipBetween,
  getFriendsSectionExpanded,
  groupFriends,
  incomingPendingRequests,
  loadFriendships,
  outgoingPendingRequests,
  relationshipFor,
  resetFriendsSectionExpandedForTests,
  sanitizeFriendSearch,
  searchProfiles,
  sendFriendRequest,
  setFriendsSectionExpanded,
  withFriendAccessibility,
  type FriendListItem,
  type FriendshipRow,
  type OnlineHubClient,
  type OnlineHubFilter,
  type ProfileRow,
} from "./friends";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) throw new Error(`${label}: expected ${right}, got ${left}`);
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

const selfId = "self";

const friendships: FriendshipRow[] = [
  { id: "f-accepted-a", requester_id: selfId, addressee_id: "ada", status: "accepted" },
  { id: "f-accepted-b", requester_id: "bea", addressee_id: selfId, status: "accepted" },
  { id: "f-in", requester_id: "cy", addressee_id: selfId, status: "pending" },
  { id: "f-out", requester_id: selfId, addressee_id: "dee", status: "pending" },
  { id: "f-block", requester_id: selfId, addressee_id: "eve", status: "blocked" },
];

assertEqual(displayInitial("ada"), "A", "initial is uppercase");
assertEqual(displayInitial("  "), "?", "blank name uses fallback initial");
assertEqual(fallbackDisplayName("player@example.com"), "player", "email local part becomes the name");
assertEqual(fallbackDisplayName(null), "PLAYER", "missing email uses PLAYER");
assertEqual(fallbackDisplayName("a".repeat(40) + "@x.com").length, 32, "fallback name is capped at 32");
assert(avatarColorFor("ada").startsWith("#"), "avatar color is a hex value");
assertEqual(avatarColorFor("ada", "#67E8F9"), "#67E8F9", "stored avatar color wins");

assertEqual(incomingPendingRequests(friendships, selfId).map((row) => row.id).join(","), "f-in", "incoming pending");
assertEqual(outgoingPendingRequests(friendships, selfId).map((row) => row.id).join(","), "f-out", "outgoing pending");
assertEqual(friendshipBetween(friendships, selfId, "ada")?.id, "f-accepted-a", "finds friendship either direction");
assertEqual(relationshipFor(friendships, selfId, "ada"), "friends", "accepted is friends");
assertEqual(relationshipFor(friendships, selfId, "cy"), "incoming", "pending addressee is incoming");
assertEqual(relationshipFor(friendships, selfId, "dee"), "outgoing", "pending requester is outgoing");
assertEqual(relationshipFor(friendships, selfId, "eve"), "blocked", "blocked relationship");
assertEqual(relationshipFor(friendships, selfId, "new"), "none", "unknown player has no relationship");
assertEqual(canSendFriendRequest(friendships, selfId, "new"), true, "can send to a new player");
assertEqual(canSendFriendRequest(friendships, selfId, selfId), false, "cannot friend self");
assertEqual(canSendFriendRequest(friendships, selfId, "ada"), false, "cannot resend to a friend");
assertEqual(canSendFriendRequest(friendships, selfId, "cy"), false, "cannot send while incoming exists");
assertEqual(canAcceptFriendRequest(friendships[2]!, selfId), true, "addressee can accept");
assertEqual(canAcceptFriendRequest(friendships[3]!, selfId), false, "requester cannot accept");
assertEqual(canDeclineFriendRequest(friendships[2]!, selfId), true, "addressee can decline");
assertEqual(canDeclineFriendRequest(friendships[3]!, selfId), true, "requester can cancel outgoing");
assertEqual(canRemoveFriend(friendships[0]!, selfId), true, "accepted friendship can be removed");
assertEqual(canRemoveFriend(friendships[2]!, selfId), false, "pending friendship is not a remove");

assertEqual(sanitizeFriendSearch("  Ad%a_  "), "Ada", "search strips wildcards");
assertEqual(friendSearchPattern("  "), null, "blank search has no pattern");
assertEqual(friendSearchPattern("Ada"), "%Ada%", "search uses a contains pattern");

const unsorted: FriendListItem[] = [
  { userId: "zed", displayName: "Zed", avatarColor: "#FACC15", status: "online", friendshipId: "1" },
  { userId: "amy", displayName: "amy", avatarColor: "#FACC15", status: "online", friendshipId: "2" },
  { userId: "bea", displayName: "Bea", avatarColor: "#FACC15", status: "away", friendshipId: "3" },
  { userId: "cal", displayName: "Cal", avatarColor: "#FACC15", status: "in_game", friendshipId: "4" },
  { userId: "dee", displayName: "Dee", avatarColor: "#FACC15", status: "away", friendshipId: "5" },
  { userId: "eve", displayName: "eve", avatarColor: "#FACC15", status: "offline", friendshipId: "6" },
  { userId: "gus", displayName: "Gus", avatarColor: "#FACC15", status: "offline", friendshipId: "7" },
  { userId: "fin", displayName: "Fin", avatarColor: "#FACC15", status: "in_game", friendshipId: "8" },
];

const grouped = groupFriends(unsorted);
assertDeepEqual(
  grouped.online.map((friend) => friend.displayName),
  ["amy", "Zed", "Bea", "Dee", "Cal", "Fin"],
  "online section sorts Online, Away, In Game, then A-Z",
);
assertDeepEqual(
  grouped.notOnline.map((friend) => friend.displayName),
  ["eve", "Gus"],
  "offline section sorts A-Z",
);

const merged = applyPresenceToFriends(
  [
    { userId: "ada", displayName: "Ada", avatarColor: "#FACC15", status: "offline", friendshipId: "1" },
    { userId: "bea", displayName: "Bea", avatarColor: "#FACC15", status: "online", friendshipId: "2" },
  ],
  {
    realtimeConnected: true,
    realtime: { ada: "away" },
    dbStatus: { ada: "offline", bea: "online" },
  },
);
assertEqual(merged[0]?.status, "away", "realtime away overrides db offline");
assertEqual(merged[1]?.status, "offline", "connected realtime without friend presence is offline");

const fallback = applyPresenceToFriends(
  [{ userId: "ada", displayName: "Ada", avatarColor: "#FACC15", status: "online", friendshipId: "1" }],
  { realtimeConnected: false, realtime: { ada: "away" }, dbStatus: { ada: "in_game" } },
);
assertEqual(fallback[0]?.status, "in_game", "disconnected realtime uses db status");

assertEqual(
  withFriendAccessibility(grouped.online[0]!).accessibilityLabel,
  "amy, ONLINE",
  "row accessibility label uses name and status",
);

const profiles: ProfileRow[] = [
  { user_id: "ada", display_name: "Ada", avatar_color: "#67E8F9", status: "online" },
  { user_id: "bea", display_name: "Bea", avatar_color: "#34D399", status: "offline" },
  { user_id: "cy", display_name: "Cy", avatar_color: "#FDA4AF", status: "away" },
  { user_id: "dee", display_name: "Dee", avatar_color: "#FCD34D", status: "offline" },
];
assertDeepEqual(
  buildFriendList(selfId, friendships, profiles).map((friend) => friend.userId).sort(),
  ["ada", "bea"],
  "friend list keeps accepted friends only",
);
const requests = buildRequestList(selfId, friendships, profiles);
assertEqual(requests.incoming[0]?.displayName, "Cy", "incoming request uses profile name");
assertEqual(requests.outgoing[0]?.displayName, "Dee", "outgoing request uses profile name");

resetFriendsSectionExpandedForTests();
assertDeepEqual(getFriendsSectionExpanded(), { online: true, notOnline: true }, "sections start expanded");
setFriendsSectionExpanded("online", false);
assertEqual(getFriendsSectionExpanded().online, false, "online collapse is remembered for the session");
assertEqual(getFriendsSectionExpanded().notOnline, true, "not-online stays expanded");
resetFriendsSectionExpandedForTests();

type Call = { table: string; action: string; payload?: unknown };

function fakeClient(handlers: {
  friendships?: unknown;
  profiles?: unknown;
}): { client: OnlineHubClient; calls: Call[] } {
  const calls: Call[] = [];
  const client: OnlineHubClient = {
    from(table: string) {
      const chain = {} as OnlineHubFilter;
      chain.select = () => {
        calls.push({ table, action: "select" });
        return chain;
      };
      chain.eq = () => chain;
      chain.neq = () => chain;
      chain.in = () => chain;
      chain.or = () => chain;
      chain.ilike = () => chain;
      chain.limit = () => chain;
      chain.maybeSingle = async () => ({ data: null, error: null });
      chain.then = (onfulfilled, onrejected) => {
        const data = table === "friendships" ? handlers.friendships ?? [] : handlers.profiles ?? [];
        return Promise.resolve({ data, error: null }).then(onfulfilled, onrejected);
      };
      return {
        select: (columns: string) => chain.select(columns),
        insert: (values) => {
          calls.push({ table, action: "insert", payload: values });
          return chain;
        },
        update: (values) => {
          calls.push({ table, action: "update", payload: values });
          return chain;
        },
        delete: () => {
          calls.push({ table, action: "delete" });
          return chain;
        },
      };
    },
  };
  return { client, calls };
}

async function testQueries() {
  const loaded = fakeClient({
    friendships: [
      { id: "f1", requester_id: selfId, addressee_id: "ada", status: "accepted" },
      { id: "bad", requester_id: selfId, addressee_id: "x", status: "nope" },
    ],
  });
  const rows = await loadFriendships(loaded.client, selfId);
  assertEqual(rows.length, 1, "invalid friendship rows are dropped");
  assertEqual(rows[0]?.status, "accepted", "accepted friendship is kept");

  const search = fakeClient({
    profiles: [{ user_id: "ada", display_name: "Ada", avatar_color: "#FACC15", status: "online" }],
  });
  const hits = await searchProfiles(search.client, selfId, "Ad");
  assertEqual(hits[0]?.display_name, "Ada", "search returns matching profiles");

  const writes = fakeClient({});
  await sendFriendRequest(writes.client, selfId, "ada");
  await acceptFriendRequest(writes.client, "f1");
  await deleteFriendship(writes.client, "f1");
  assertEqual(writes.calls.some((call) => call.action === "insert"), true, "send inserts a friendship");
  assertEqual(writes.calls.some((call) => call.action === "update"), true, "accept updates a friendship");
  assertEqual(writes.calls.some((call) => call.action === "delete"), true, "decline/remove deletes a friendship");
}

void testQueries().then(() => {
  console.log("friends.test.ts passed");
});
