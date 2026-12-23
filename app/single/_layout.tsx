import { Stack } from "expo-router";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { stackAnimation } from "../../utils/modeSelect";

export default function SinglePlayerLayout() {
  const motion = stackAnimation(useReduceMotion());
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        gestureEnabled: false,
        animation: motion.animation,
        animationDuration: motion.animationDuration,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="login" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="home" />
      <Stack.Screen name="matchmaking" />
      <Stack.Screen name="kicked" />
      <Stack.Screen name="removed" />
      <Stack.Screen name="match-ended" />
      <Stack.Screen name="practice" />
    </Stack>
  );
}
