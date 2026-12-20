import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { Provider } from "react-redux";
import { CardErrorToast } from "../components/CardErrorToast";
import { BlockedUsersSync } from "../components/moderation/BlockedUsersSync";
import { OnlineToast } from "../components/online-hub/OnlineToast";
import { ReconnectingBanner } from "../components/online-hub/ReconnectingBanner";
import { ServerShutdownBanner } from "../components/ServerShutdownBanner";
import "../global.css";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import { authSession, startSupabaseAutoRefresh } from "../store/authSession";
import { store } from "../store/store";
import { hydrateAnalyticsConsent } from "../utils/analytics";
import { stackAnimation } from "../utils/modeSelect";

if (!(StyleSheet as any).absoluteFillObject) {
  (StyleSheet as any).absoluteFillObject = StyleSheet.absoluteFill;
}

export default function RootLayout() {
  const motion = stackAnimation(useReduceMotion());

  useEffect(() => {
    void authSession.hydrate();
    void hydrateAnalyticsConsent();
    const stopRefresh = startSupabaseAutoRefresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (!isSupabaseConfigured()) return;
      try {
        const client = getSupabaseClient();
        if (state === "active") void client.auth.startAutoRefresh();
        else void client.auth.stopAutoRefresh();
      } catch {
        // Missing Supabase env must not crash startup.
      }
    });
    return () => {
      stopRefresh();
      subscription.remove();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade",
            gestureEnabled: false,
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen
            name="multiplayer"
            options={{
              animation: motion.animation,
              animationDuration: motion.animationDuration,
            }}
          />
          <Stack.Screen
            name="single"
            options={{
              animation: motion.animation,
              animationDuration: motion.animationDuration,
            }}
          />
          <Stack.Screen name="lobby" />
          <Stack.Screen name="chart" />
          <Stack.Screen name="game" />
          <Stack.Screen name="podium" />
        </Stack>
        <BlockedUsersSync />
        <CardErrorToast />
        <OnlineToast />
        <ReconnectingBanner />
        <ServerShutdownBanner />
        <StatusBar style="auto" />
      </Provider>
    </GestureHandlerRootView>
  );
}
