import { Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { clearServerShutdownNotice } from "../store/lobbySlice";
import { RootState } from "../store/store";

/**
 * Global notice after the server broadcasts `server_shutting_down`.
 * Stays up after the socket drops so a match or lobby disconnect is explained.
 */
export function ServerShutdownBanner() {
  const dispatch = useDispatch();
  const notice = useSelector((state: RootState) => state.lobby.serverShutdownNotice);
  const theme = useSelector((state: RootState) => state.lobby.theme) || "light";
  const isDark = theme === "dark";

  if (!notice) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: 64,
        left: 0,
        right: 0,
        zIndex: 100001,
        elevation: 100001,
        alignItems: "center",
        paddingHorizontal: 24,
      }}
    >
      <View style={{ maxWidth: 420, width: "100%" }}>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            right: -4,
            bottom: -4,
            backgroundColor: isDark ? "#ffffff" : "#000000",
            borderRadius: 16,
          }}
        />
        <View
          accessibilityRole="alert"
          className="bg-amber-400 border-4 border-black rounded-2xl px-4 py-3"
        >
          <Text className="text-black font-black text-xs uppercase tracking-wide text-center">
            {notice.message}
          </Text>
          <TouchableOpacity
            onPress={() => dispatch(clearServerShutdownNotice())}
            className="mt-2 items-center"
          >
            <Text className="text-black font-black text-xs tracking-widest uppercase">
              Dismiss
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
