import { useEffect } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useHubTheme } from "../../hooks/useHubTheme";
import { clearOnlineToast } from "../../store/lobbySlice";
import { RootState } from "../../store/store";
import { ONLINE_TOAST_MS } from "../../utils/onlineEdgeCases";
import { HUB_YELLOW } from "./chrome";

/** Non-blocking comic-pop toast for online countdown, join, and leave events. */
export function OnlineToast() {
  const dispatch = useDispatch();
  const hub = useHubTheme();
  const toast = useSelector((state: RootState) => state.lobby.onlineToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      dispatch(clearOnlineToast());
    }, ONLINE_TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: 64,
        left: 0,
        right: 0,
        zIndex: 100002,
        elevation: 100002,
        alignItems: "center",
        paddingHorizontal: 24,
      }}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => dispatch(clearOnlineToast())}
        style={{ maxWidth: 420, width: "100%" }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            right: -4,
            bottom: -4,
            backgroundColor: hub.shadow,
            borderRadius: 16,
          }}
        />
        <View
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: HUB_YELLOW,
            borderWidth: 4,
            borderColor: hub.border,
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <Text className="text-black font-black text-xs uppercase tracking-wide text-center">
            {toast.message}
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}
