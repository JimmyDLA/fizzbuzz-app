/**
 * Presence status, Realtime merge rules, and the online-hub Presence channel.
 * Realtime wins while the channel is connected; otherwise the hub falls back
 * to `profiles.status`, then `'offline'`.
 */

export const PRESENCE_STATUSES = ["online", "in_game", "away", "offline"] as const;

export type PresenceStatus = (typeof PRESENCE_STATUSES)[number];

export const ONLINE_HUB_PRESENCE_CHANNEL = "online-hub-presence";

export const PRESENCE_LABELS: Record<PresenceStatus, string> = {
  online: "ONLINE",
  in_game: "IN GAME",
  away: "AWAY",
  offline: "OFFLINE",
};

export type PresencePayload = {
  user_id: string;
  status: PresenceStatus;
};

export type PresenceMergeInput = {
  realtimeConnected: boolean;
  realtimeStatus?: string | null;
  dbStatus?: string | null;
};

const ONLINE_GROUP_RANK: Record<Exclude<PresenceStatus, "offline">, number> = {
  online: 0,
  away: 1,
  in_game: 2,
};

export function isPresenceStatus(value: unknown): value is PresenceStatus {
  return typeof value === "string" && (PRESENCE_STATUSES as readonly string[]).includes(value);
}

export function normalizePresenceStatus(value: unknown): PresenceStatus {
  return isPresenceStatus(value) ? value : "offline";
}

export function presenceLabel(status: PresenceStatus): string {
  return PRESENCE_LABELS[status];
}

export function isListedOnline(status: PresenceStatus): boolean {
  return status !== "offline";
}

export function onlineGroupRank(status: PresenceStatus): number {
  if (status === "offline") return 3;
  return ONLINE_GROUP_RANK[status];
}

/** Realtime overrides DB status while the Presence channel is connected. */
export function mergePresenceStatus(input: PresenceMergeInput): PresenceStatus {
  if (input.realtimeConnected && isPresenceStatus(input.realtimeStatus)) {
    return input.realtimeStatus;
  }
  if (input.realtimeConnected) {
    return "offline";
  }
  return normalizePresenceStatus(input.dbStatus);
}

export function friendRowAccessibilityLabel(name: string, status: PresenceStatus): string {
  return `${name}, ${presenceLabel(status)}`;
}

export function parsePresencePayload(value: unknown): PresencePayload | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { user_id?: unknown; status?: unknown };
  if (typeof record.user_id !== "string" || !record.user_id) return null;
  if (!isPresenceStatus(record.status)) return null;
  return { user_id: record.user_id, status: record.status };
}

/** Flatten a Supabase `presenceState()` map into user_id -> status. */
export function presenceMapFromState(state: Record<string, unknown> | null | undefined): Record<string, PresenceStatus> {
  const next: Record<string, PresenceStatus> = {};
  if (!state) return next;
  for (const entries of Object.values(state)) {
    const list = Array.isArray(entries) ? entries : [entries];
    for (const entry of list) {
      const payload = parsePresencePayload(entry);
      if (!payload) continue;
      next[payload.user_id] = payload.status;
    }
  }
  return next;
}

export type PresenceChannelLike = {
  on(
    type: "presence",
    filter: { event: "sync" | "join" | "leave" },
    callback: () => void,
  ): PresenceChannelLike;
  subscribe(callback?: (status: string) => void): PresenceChannelLike;
  track(payload: PresencePayload): Promise<unknown>;
  untrack(): Promise<unknown>;
  presenceState(): Record<string, unknown>;
};

export type PresenceClientLike = {
  channel(name: string, options?: { config?: { presence?: { key?: string } } }): PresenceChannelLike;
  removeChannel(channel: PresenceChannelLike): Promise<unknown> | unknown;
};

export type OnlineHubPresenceHandle = {
  stop(): Promise<void>;
};

export function subscribeOnlineHubPresence(options: {
  client: PresenceClientLike;
  userId: string;
  status?: PresenceStatus;
  onSync: (presence: Record<string, PresenceStatus>, connected: boolean) => void;
}): OnlineHubPresenceHandle {
  const status = options.status ?? "online";
  const channel = options.client.channel(ONLINE_HUB_PRESENCE_CHANNEL, {
    config: { presence: { key: options.userId } },
  });

  const emit = (connected: boolean) => {
    options.onSync(presenceMapFromState(channel.presenceState()), connected);
  };

  channel
    .on("presence", { event: "sync" }, () => emit(true))
    .on("presence", { event: "join" }, () => emit(true))
    .on("presence", { event: "leave" }, () => emit(true))
    .subscribe((subscribeStatus) => {
      if (subscribeStatus === "SUBSCRIBED") {
        void channel.track({ user_id: options.userId, status }).then(() => emit(true));
        return;
      }
      if (
        subscribeStatus === "CHANNEL_ERROR" ||
        subscribeStatus === "TIMED_OUT" ||
        subscribeStatus === "CLOSED"
      ) {
        options.onSync({}, false);
      }
    });

  return {
    async stop() {
      try {
        await channel.untrack();
      } catch {
        // Leaving the hub still tears the channel down if untrack fails.
      }
      await options.client.removeChannel(channel);
    },
  };
}

export async function checkOnlineHubConnection(options: {
  fetchImpl?: typeof fetch;
  url?: string | null;
  timeoutMs?: number;
  onlineHint?: boolean | null;
}): Promise<boolean> {
  if (options.onlineHint === false) return false;
  const url = options.url?.trim();
  if (!url) return true;
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 4000;
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      signal: controller?.signal,
    });
    return response.ok || response.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
