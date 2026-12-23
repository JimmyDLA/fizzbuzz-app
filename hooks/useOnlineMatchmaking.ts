import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import { colyseusService } from "../store/colyseusService";
import { store } from "../store/store";
import {
  DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE,
  SIGN_IN_AGAIN_MESSAGE,
  isDisplayNameNotAllowedJoinError,
  onlineJoinErrorMessage,
  resolveOnlineAccessToken,
} from "../utils/matchmaking";
import { isOnlineJoinAbandoned } from "../utils/onlineJoinLifecycle";
import {
  REPORT_COOLDOWN_MESSAGE,
  cooldownRemainingMs,
  parseReportCooldown,
  parseRequeueCooldown,
} from "../utils/onlineEdgeCases";
import { loadBlockedUsers } from "../utils/blockedUsers";

export type MatchmakingJoinState =
  | { status: "connecting" }
  | { status: "joined" }
  | { status: "auth"; message: typeof SIGN_IN_AGAIN_MESSAGE }
  | {
      status: "cooldown";
      kind: "requeue" | "report";
      message: string;
      remainingMs: number;
      cooldownUntil: number;
    }
  | { status: "display_name"; message: typeof DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE }
  | { status: "error"; message: string };

export function useOnlineMatchmaking() {
  const [joinState, setJoinState] = useState<MatchmakingJoinState>({ status: "connecting" });
  const startedRef = useRef(false);
  const mountedRef = useRef(true);

  const join = useCallback(async () => {
    if (!mountedRef.current) return;
    setJoinState({ status: "connecting" });
    const storedUntil = store.getState().lobby.requeueCooldownUntil;
    const storedRemaining = cooldownRemainingMs(storedUntil, Date.now());
    if (storedRemaining > 0) {
      setJoinState({
        status: "cooldown",
        kind: "requeue",
        message: "You're on a short cooldown for not readying up.",
        remainingMs: storedRemaining,
        cooldownUntil: storedUntil,
      });
      return;
    }
    void loadBlockedUsers().catch(() => undefined);
    if (!isSupabaseConfigured()) {
      setJoinState({ status: "auth", message: SIGN_IN_AGAIN_MESSAGE });
      return;
    }
    try {
      const token = await resolveOnlineAccessToken(getSupabaseClient().auth);
      if (!mountedRef.current) return;
      if (!token.ok) {
        setJoinState({ status: "auth", message: token.message });
        return;
      }
      if (colyseusService.room && store.getState().lobby.matchKind === "online") {
        setJoinState({ status: "joined" });
        return;
      }
      const roomId = await colyseusService.connectOnline(token.accessToken);
      if (!mountedRef.current) return;
      if (!roomId || !colyseusService.room) return;
      setJoinState({ status: "joined" });
    } catch (error) {
      if (!mountedRef.current || isOnlineJoinAbandoned(error)) return;
      const reportCooldown = parseReportCooldown(error);
      if (reportCooldown) {
        setJoinState({
          status: "cooldown",
          kind: "report",
          message: REPORT_COOLDOWN_MESSAGE,
          remainingMs: reportCooldown.remainingMs,
          cooldownUntil: reportCooldown.cooldownUntil,
        });
        return;
      }
      const cooldown = parseRequeueCooldown(error);
      if (cooldown) {
        colyseusService.noteRequeueCooldown(cooldown.cooldownUntil);
        setJoinState({
          status: "cooldown",
          kind: "requeue",
          message: onlineJoinErrorMessage(error),
          remainingMs: cooldown.remainingMs,
          cooldownUntil: cooldown.cooldownUntil,
        });
        return;
      }
      if (isDisplayNameNotAllowedJoinError(error)) {
        setJoinState({
          status: "display_name",
          message: DISPLAY_NAME_NOT_ALLOWED_JOIN_MESSAGE,
        });
        return;
      }
      const message = onlineJoinErrorMessage(error);
      if (message === SIGN_IN_AGAIN_MESSAGE) {
        setJoinState({ status: "auth", message });
        return;
      }
      setJoinState({ status: "error", message });
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void join();
  }, [join]);

  useEffect(() => {
    if (joinState.status !== "cooldown") return;
    if (cooldownRemainingMs(joinState.cooldownUntil, Date.now()) > 0) return;
    startedRef.current = false;
  }, [joinState]);

  return { joinState, retry: join };
}
