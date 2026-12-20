import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import { colyseusService } from "../store/colyseusService";
import { store } from "../store/store";
import {
  SIGN_IN_AGAIN_MESSAGE,
  onlineJoinErrorMessage,
  resolveOnlineAccessToken,
} from "../utils/matchmaking";

export type MatchmakingJoinState =
  | { status: "connecting" }
  | { status: "joined" }
  | { status: "auth"; message: typeof SIGN_IN_AGAIN_MESSAGE }
  | { status: "error"; message: string };

export function useOnlineMatchmaking() {
  const [joinState, setJoinState] = useState<MatchmakingJoinState>({ status: "connecting" });
  const startedRef = useRef(false);

  const join = useCallback(async () => {
    setJoinState({ status: "connecting" });
    if (!isSupabaseConfigured()) {
      setJoinState({ status: "auth", message: SIGN_IN_AGAIN_MESSAGE });
      return;
    }
    try {
      const token = await resolveOnlineAccessToken(getSupabaseClient().auth);
      if (!token.ok) {
        setJoinState({ status: "auth", message: token.message });
        return;
      }
      if (colyseusService.room && store.getState().lobby.matchKind === "online") {
        setJoinState({ status: "joined" });
        return;
      }
      await colyseusService.connectOnline(token.accessToken);
      setJoinState({ status: "joined" });
    } catch (error) {
      const message = onlineJoinErrorMessage(error);
      if (message === SIGN_IN_AGAIN_MESSAGE) {
        setJoinState({ status: "auth", message });
        return;
      }
      setJoinState({ status: "error", message });
    }
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void join();
  }, [join]);

  return { joinState, retry: join };
}
