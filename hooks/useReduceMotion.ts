import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Same source as `RoundsPicker`: the OS reduce-motion flag, including changes
 * while the screen is open. `null` until the first read settles.
 */
export function useReduceMotion(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (value) => {
        if (active) setEnabled(value);
      },
      () => {
        if (active) setEnabled(false);
      },
    );
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      setEnabled(value);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return enabled;
}
