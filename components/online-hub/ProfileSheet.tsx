import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { getServerHttpUrl } from "../../utils/appServerUrl";
import {
  displayNameCooldown,
  displayNameCooldownOnDateMessage,
  validateDisplayName,
} from "../../utils/displayName";
import type { StatsRow } from "../../utils/friends";
import { DisplayNameForm } from "./DisplayNameForm";
import { InitialAvatar } from "./InitialAvatar";
import { HubSheet, SheetAction } from "./HubSheet";
import { StatsGrid } from "./StatsGrid";
import { HUB_YELLOW } from "./chrome";

export function ProfileSheet({
  visible,
  displayName,
  displayNameUpdatedAt,
  displayNameConfirmed,
  autoEditName = false,
  avatarColor,
  stats,
  busy,
  onClose,
  onSignOut,
  onSaveDisplayName,
}: {
  visible: boolean;
  displayName: string;
  displayNameUpdatedAt?: string | null;
  displayNameConfirmed?: boolean | null;
  autoEditName?: boolean;
  avatarColor: string;
  stats: StatsRow;
  busy: boolean;
  onClose: () => void;
  onSignOut: () => void;
  onSaveDisplayName: (displayName: string) => Promise<void>;
}) {
  const hub = useHubTheme();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(displayName);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const cooldown = displayNameCooldown(displayNameUpdatedAt, new Date(), displayNameConfirmed);
  const cooldownMessage = displayNameCooldownOnDateMessage(cooldown);

  useEffect(() => {
    if (!visible) {
      setEditing(false);
      setError(null);
      setSaving(false);
      return;
    }
    setValue(displayName);
    if (autoEditName && cooldown.allowed) {
      setEditing(true);
      setError(null);
    }
  }, [autoEditName, cooldown.allowed, displayName, visible]);

  const confirmSignOut = () => {
    Alert.alert("Sign Out", "Sign out of Single Player?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: onSignOut },
    ]);
  };

  const save = async () => {
    if (saving || busy || !cooldown.allowed) return;
    setSaving(true);
    setError(null);
    try {
      const result = await validateDisplayName(value, { httpUrl: getServerHttpUrl() });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await onSaveDisplayName(result.displayName);
      setEditing(false);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not save display name.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <HubSheet visible={visible} title="PROFILE" onClose={onClose}>
      <View style={{ alignItems: "center", marginBottom: 8 }}>
        <InitialAvatar name={displayName} color={avatarColor || HUB_YELLOW} size={72} status="online" badgeSize={22} />
        <Text
          className={`${hub.inkClass} font-black uppercase`}
          numberOfLines={1}
          style={{ fontSize: 20, marginTop: 10, letterSpacing: 0.5 }}
        >
          {displayName}
        </Text>
      </View>
      <StatsGrid stats={stats} />

      <Text className={`${hub.inkClass} font-black uppercase`} style={{ marginTop: 18, fontSize: 13 }}>
        CHANGE DISPLAY NAME
      </Text>
      {cooldown.allowed ? (
        editing ? (
          <View style={{ marginTop: 8 }}>
            <DisplayNameForm value={value} onChange={setValue} error={error} disabled={saving || busy} />
            <SheetAction
              label={saving ? "SAVING…" : "SAVE NAME"}
              disabled={saving || busy}
              onPress={() => {
                void save();
              }}
            />
            <SheetAction
              label="CANCEL"
              tone="white"
              disabled={saving}
              onPress={() => {
                setEditing(false);
                setValue(displayName);
                setError(null);
              }}
            />
          </View>
        ) : (
          <SheetAction
            label="CHANGE DISPLAY NAME"
            tone="white"
            disabled={busy}
            onPress={() => {
              setValue(displayName);
              setError(null);
              setEditing(true);
            }}
          />
        )
      ) : (
        <Text className={`${hub.inkClass} font-semibold`} style={{ marginTop: 8, fontSize: 13 }}>
          {cooldownMessage}
        </Text>
      )}

      <SheetAction label="SIGN OUT" tone="rose" disabled={busy} onPress={confirmSignOut} />
    </HubSheet>
  );
}
