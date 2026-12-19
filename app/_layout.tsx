import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { Provider } from "react-redux";
import { CardErrorToast } from "../components/CardErrorToast";
import { ServerShutdownBanner } from "../components/ServerShutdownBanner";
import "../global.css";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { authSession } from "../store/authSession";
import { store } from "../store/store";
import { stackAnimation } from "../utils/modeSelect";

if (!(StyleSheet as any).absoluteFillObject) {
  (StyleSheet as any).absoluteFillObject = StyleSheet.absoluteFill;
}

export default function RootLayout() {
  const motion = stackAnimation(useReduceMotion());

  useEffect(() => {
    void authSession.hydrate();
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
        <CardErrorToast />
        <ServerShutdownBanner />
        <StatusBar style="auto" />
      </Provider>
    </GestureHandlerRootView>
  );
}
