import { Text } from "react-native";
import { useHubTheme } from "../hooks/useHubTheme";
import {
  DELETE_ACCOUNT_BUSY_LABEL,
  DELETE_ACCOUNT_CANCEL_LABEL,
  DELETE_ACCOUNT_CONFIRM_LABEL,
  DELETE_ACCOUNT_DONE_LABEL,
  DELETE_ACCOUNT_EXPLANATION,
  DELETE_ACCOUNT_TITLE,
  ACCOUNT_DELETED_MESSAGE,
} from "../utils/accountDeletion";
import { HubSheet, SheetAction } from "./online-hub/HubSheet";

export function DeleteAccountSheet({
  visible,
  busy = false,
  error = null,
  success = false,
  onConfirm,
  onCancel,
  onDone,
}: {
  visible: boolean;
  busy?: boolean;
  error?: string | null;
  success?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onDone?: () => void;
}) {
  const hub = useHubTheme();
  return (
    <HubSheet
      visible={visible}
      title={DELETE_ACCOUNT_TITLE}
      onClose={() => {
        if (busy) return;
        if (success) {
          onDone?.();
          return;
        }
        onCancel();
      }}
    >
      {success ? (
        <>
          <Text className={`${hub.inkClass} font-semibold`} style={{ fontSize: 13, marginBottom: 10 }}>
            {ACCOUNT_DELETED_MESSAGE}
          </Text>
          <SheetAction label={DELETE_ACCOUNT_DONE_LABEL} onPress={() => onDone?.()} />
        </>
      ) : (
        <>
          <Text className={`${hub.inkClass} font-semibold`} style={{ fontSize: 13, marginBottom: 10 }}>
            {DELETE_ACCOUNT_EXPLANATION}
          </Text>
          {error ? (
            <Text
              accessibilityRole="alert"
              className={`${hub.inkClass} font-black uppercase text-center`}
              style={{ fontSize: 12, marginBottom: 8 }}
            >
              {error}
            </Text>
          ) : null}
          <SheetAction
            label={busy ? DELETE_ACCOUNT_BUSY_LABEL : DELETE_ACCOUNT_CONFIRM_LABEL}
            tone="rose"
            disabled={busy}
            onPress={onConfirm}
          />
          <SheetAction
            label={DELETE_ACCOUNT_CANCEL_LABEL}
            tone="white"
            disabled={busy}
            onPress={onCancel}
          />
        </>
      )}
    </HubSheet>
  );
}
