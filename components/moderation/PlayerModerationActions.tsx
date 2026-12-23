import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { useBlockedUserIds } from "../../hooks/useBlockedUsers";
import { useHubTheme } from "../../hooks/useHubTheme";
import { RootState } from "../../store/store";
import { blockUserAndRemember, unblockUserAndRemember } from "../../utils/blockedUsers";
import {
  BLOCKED_PLAYER_NAME,
  blockErrorMessage,
  canModerateOnlinePlayer,
  getVisiblePlayerName,
} from "../../utils/moderation";
import { HubSheet, SheetAction } from "../online-hub/HubSheet";
import { ReportPlayerSheet } from "./ReportPlayerSheet";

export function PlayerModerationActions({
  userId,
  displayName,
  isSelf,
  compact = false,
}: {
  userId?: string | null;
  displayName: string;
  isSelf: boolean;
  compact?: boolean;
}) {
  const hub = useHubTheme();
  const matchKind = useSelector((state: RootState) => state.lobby.matchKind);
  const roomId = useSelector((state: RootState) => state.lobby.roomId);
  const blockedUserIds = useBlockedUserIds();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canModerateOnlinePlayer({ matchKind, isSelf, userId })) return null;

  const blocked = Boolean(userId && blockedUserIds.has(userId));
  const visibleName = getVisiblePlayerName(userId, displayName, blockedUserIds);

  const runBlockToggle = async () => {
    if (!userId || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (blocked) await unblockUserAndRemember(userId);
      else await blockUserAndRemember(userId);
      setConfirmBlock(false);
      setMenuOpen(false);
    } catch (caught) {
      setError(blockErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Report or block ${visibleName}`}
        onPress={() => {
          setError(null);
          setMenuOpen(true);
        }}
        style={{
          minWidth: compact ? 36 : 44,
          minHeight: compact ? 32 : 36,
          paddingHorizontal: compact ? 8 : 10,
          borderRadius: 12,
          borderWidth: 2,
          borderColor: hub.border,
          backgroundColor: hub.whiteFill,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text className={`${hub.inkClass} font-black`} style={{ fontSize: compact ? 16 : 18 }}>
          ⋯
        </Text>
      </Pressable>

      <HubSheet visible={menuOpen} title={visibleName.toUpperCase()} onClose={() => setMenuOpen(false)}>
        <SheetAction
          label="REPORT"
          tone="rose"
          onPress={() => {
            setMenuOpen(false);
            setReportOpen(true);
          }}
        />
        <SheetAction
          label={blocked ? "UNBLOCK" : "BLOCK"}
          tone={blocked ? "white" : "yellow"}
          onPress={() => {
            setMenuOpen(false);
            if (blocked) void runBlockToggle();
            else setConfirmBlock(true);
          }}
        />
      </HubSheet>

      <HubSheet
        visible={confirmBlock}
        title="BLOCK PLAYER"
        onClose={() => {
          if (!busy) setConfirmBlock(false);
        }}
      >
        <Text className={`${hub.inkClass} font-semibold`} style={{ fontSize: 13, marginBottom: 8 }}>
          Block {visibleName}? Their name will show as {BLOCKED_PLAYER_NAME} on this device.
        </Text>
        {error ? (
          <Text className={`${hub.inkClass} font-black uppercase text-center`} style={{ fontSize: 12, marginBottom: 8 }}>
            {error}
          </Text>
        ) : null}
        <SheetAction
          label={busy ? "BLOCKING…" : "BLOCK"}
          tone="rose"
          disabled={busy}
          onPress={() => {
            void runBlockToggle();
          }}
        />
        <SheetAction label="CANCEL" tone="white" disabled={busy} onPress={() => setConfirmBlock(false)} />
      </HubSheet>

      <ReportPlayerSheet
        visible={reportOpen}
        playerName={visibleName}
        reportedUserId={userId ?? ""}
        matchId={roomId}
        onClose={() => setReportOpen(false)}
      />
    </View>
  );
}
