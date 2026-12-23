import { useRouter } from "expo-router";
import { useCallback, useEffect } from "react";
import { BackHandler, Platform } from "react-native";
import { screenBackAction } from "../utils/modeSelect";
import { exitReplace } from "../utils/screenTransitions";

/**
 * Top-left Back and the Android hardware button share one action.
 * `replace` always lands on `fallback` (Single Player Home goes straight to Mode Select).
 */
export function useScreenBack(fallback: string, mode: "auto" | "replace" = "auto"): () => void {
  const router = useRouter();
  const onBack = useCallback(() => {
    const action = screenBackAction(mode, router.canGoBack(), fallback);
    if (action.type === "back") router.back();
    else exitReplace(router, action.href);
  }, [fallback, mode, router]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  return onBack;
}
