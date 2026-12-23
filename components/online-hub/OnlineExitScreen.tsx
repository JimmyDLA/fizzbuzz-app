import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { useHubTheme } from "../../hooks/useHubTheme";
import { RetroButton } from "../RetroButton";
import { colyseusService } from "../../store/colyseusService";
import { clearOnlineExit } from "../../store/lobbySlice";
import { RootState } from "../../store/store";
import { SINGLE_HOME_ROUTE, SINGLE_MATCHMAKING_ROUTE } from "../../utils/matchmaking";
import { exitTo, forwardReplace } from "../../utils/screenTransitions";
import {
  IDLE_KICK_TITLE,
  MATCH_ENDED_BODY,
  MATCH_ENDED_TITLE,
  SEAT_EXPIRED_TITLE,
  cooldownRemainingMs,
  formatCooldownCountdown,
  type OnlineExitKind,
} from "../../utils/onlineEdgeCases";
import { HubBackdrop } from "./HubBackdrop";
import { HardShadow } from "./chrome";

const COPY: Record<OnlineExitKind, { title: string; body: string; primary: string }> = {
  "idle-kick": {
    title: IDLE_KICK_TITLE,
    body: "Ready up next time so the lobby can start.",
    primary: "RE-QUEUE",
  },
  "seat-expired": {
    title: SEAT_EXPIRED_TITLE,
    body: "The reconnect window closed before you could rejoin.",
    primary: "RE-QUEUE",
  },
  "match-ended": {
    title: MATCH_ENDED_TITLE,
    body: MATCH_ENDED_BODY,
    primary: "PLAY AGAIN",
  },
};

export function OnlineExitScreen({ kind }: { kind: OnlineExitKind }) {
  const router = useRouter();
  const dispatch = useDispatch();
  const hub = useHubTheme();
  const stored = useSelector((state: RootState) => state.lobby.onlineExit);
  const cooldownUntil = useSelector((state: RootState) => state.lobby.requeueCooldownUntil);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const remainingMs = cooldownRemainingMs(cooldownUntil, nowMs);
  const coolingDown = remainingMs > 0;
  const copy = COPY[kind];
  const custom = stored && stored.kind === kind ? stored.message.trim() : "";
  const title = kind === "match-ended" ? copy.title : custom || copy.title;
  const body = kind === "match-ended" ? custom || copy.body : copy.body;

  useEffect(() => {
    if (!coolingDown) return;
    const timer = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(timer);
  }, [coolingDown]);

  const goHome = () => {
    dispatch(clearOnlineExit());
    colyseusService.disconnect();
    exitTo(router, SINGLE_HOME_ROUTE);
  };

  const requeue = () => {
    if (coolingDown) return;
    dispatch(clearOnlineExit());
    colyseusService.disconnect();
    forwardReplace(router, SINGLE_MATCHMAKING_ROUTE);
  };

  return (
    <HubBackdrop>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16, justifyContent: "center" }} edges={["top", "bottom"]}>
        <HardShadow offset={6} radius={24}>
          <View
            style={{
              backgroundColor: hub.surface,
              borderWidth: 3,
              borderColor: hub.border,
              borderRadius: 24,
              padding: 24,
              alignItems: "center",
            }}
          >
            <Text className={`${hub.inkClass} font-black uppercase text-center`} style={{ fontSize: 22 }}>
              {title}
            </Text>
            <Text className={`${hub.inkClass} font-semibold text-center`} style={{ fontSize: 14, marginTop: 10 }}>
              {body}
            </Text>
            {coolingDown ? (
              <Text
                className={`${hub.inkClass} font-black uppercase text-center`}
                style={{ fontSize: 16, marginTop: 16, letterSpacing: 0.4 }}
              >
                {formatCooldownCountdown(remainingMs)}
              </Text>
            ) : null}
            <View style={{ width: "100%", marginTop: 20 }}>
              <RetroButton
                title={copy.primary}
                variant="primary"
                labelColorClass="text-black"
                disabled={coolingDown}
                onPress={requeue}
              />
              <RetroButton
                title="HOME"
                variant="neutral"
                size="md"
                faceHeight={56}
                labelColorClass={hub.isDark ? "text-white" : "text-black"}
                onPress={goHome}
              />
            </View>
          </View>
        </HardShadow>
      </SafeAreaView>
    </HubBackdrop>
  );
}
