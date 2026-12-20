import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { getServerHttpUrl } from "../utils/appServerUrl";
import {
  createOnlinePresencePoller,
  onlinePresenceView,
  ONLINE_PRESENCE_POLL_MS,
  type OnlinePresenceSnapshot,
  type OnlinePresenceState,
  type OnlinePresenceView,
} from "../utils/onlinePlayerCount";

export type UseOnlinePresenceOptions = {
  httpUrl?: string | null;
  fetchImpl?: typeof fetch;
  pollMs?: number;
};

export type UseOnlinePresenceResult = OnlinePresenceState & {
  view: OnlinePresenceView;
};

/**
 * Live online-mode player count for `/single/home`.
 * Fetches on focus, polls while the screen is focused, and stops on blur.
 */
export function useOnlinePresence(options: UseOnlinePresenceOptions = {}): UseOnlinePresenceResult {
  const [state, setState] = useState<OnlinePresenceState>({ status: "idle", snapshot: null });
  const snapshotRef = useRef<OnlinePresenceSnapshot | null>(null);
  snapshotRef.current = state.snapshot;

  const httpUrl = options.httpUrl;
  const fetchImpl = options.fetchImpl;
  const pollMs = options.pollMs ?? ONLINE_PRESENCE_POLL_MS;

  useFocusEffect(
    useCallback(() => {
      const poller = createOnlinePresencePoller({
        httpUrl: httpUrl === undefined ? getServerHttpUrl() : httpUrl,
        fetchImpl,
        intervalMs: pollMs,
        getLastSnapshot: () => snapshotRef.current,
        onChange: setState,
      });
      poller.start();
      return () => {
        poller.stop();
      };
    }, [fetchImpl, httpUrl, pollMs]),
  );

  return {
    ...state,
    view: onlinePresenceView(state),
  };
}
