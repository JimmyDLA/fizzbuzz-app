import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import {
  REPORT_NOTE_MAX_LENGTH,
  REPORT_REASON_OPTIONS,
  REPORT_SUCCESS_MESSAGE,
  reportErrorMessage,
  reportNoteCount,
  reportPlayer,
  type ReportReason,
} from "../../utils/moderation";
import { noteOnlineReportSent } from "../../utils/onlineAnalytics";
import { HubSheet, SheetAction } from "../online-hub/HubSheet";

export function ReportPlayerSheet({
  visible,
  playerName,
  reportedUserId,
  matchId,
  onClose,
  submitReport = reportPlayer,
}: {
  visible: boolean;
  playerName: string;
  reportedUserId: string;
  matchId?: string | null;
  onClose: () => void;
  submitReport?: typeof reportPlayer;
}) {
  const hub = useHubTheme();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!visible) {
      setReason(null);
      setNote("");
      setBusy(false);
      setError(null);
      setSuccess(false);
    }
  }, [visible]);

  const submit = async () => {
    if (!reason || busy) return;
    setBusy(true);
    setError(null);
    try {
      await submitReport({
        reportedUserId,
        matchId: matchId ?? null,
        reason,
        note,
      });
      noteOnlineReportSent();
      setSuccess(true);
    } catch (caught) {
      setError(reportErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <HubSheet visible={visible} title="REPORT PLAYER" onClose={onClose}>
      <Text className={`${hub.inkClass} font-semibold`} style={{ fontSize: 13, marginBottom: 10 }}>
        {success ? REPORT_SUCCESS_MESSAGE : `Report ${playerName}. Pick a reason.`}
      </Text>
      {success ? (
        <SheetAction label="DONE" onPress={onClose} />
      ) : (
        <>
          {REPORT_REASON_OPTIONS.map((option) => {
            const selected = reason === option.value;
            return (
              <SheetAction
                key={option.value}
                label={option.label.toUpperCase()}
                tone={selected ? "yellow" : "white"}
                disabled={busy}
                onPress={() => setReason(option.value)}
              />
            );
          })}
          <Text className={`${hub.inkClass} font-black uppercase`} style={{ fontSize: 11, marginTop: 14, letterSpacing: 0.5 }}>
            NOTE (OPTIONAL)
          </Text>
          <TextInput
            accessibilityLabel="Report note"
            value={note}
            onChangeText={(value) => setNote(value.slice(0, REPORT_NOTE_MAX_LENGTH))}
            maxLength={REPORT_NOTE_MAX_LENGTH}
            multiline
            placeholder="Add details if you want"
            placeholderTextColor={hub.placeholder}
            editable={!busy}
            style={{
              marginTop: 8,
              minHeight: 88,
              borderWidth: 3,
              borderColor: hub.border,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 10,
              backgroundColor: hub.input,
              color: hub.ink,
              fontWeight: "700",
              textAlignVertical: "top",
            }}
          />
          <Text
            accessibilityLabel={`${reportNoteCount(note)} of ${REPORT_NOTE_MAX_LENGTH} characters`}
            className={`${hub.inkClass} font-black`}
            style={{ fontSize: 11, marginTop: 6, textAlign: "right" }}
          >
            {reportNoteCount(note)}/{REPORT_NOTE_MAX_LENGTH}
          </Text>
          {error ? (
            <View
              style={{
                marginTop: 10,
                backgroundColor: "#fda4af",
                borderWidth: 3,
                borderColor: hub.border,
                borderRadius: 12,
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
            >
              <Text className="text-black font-black uppercase text-center" style={{ fontSize: 12 }}>
                {error}
              </Text>
            </View>
          ) : null}
          <SheetAction
            label={busy ? "SENDING…" : "SUBMIT REPORT"}
            tone="rose"
            disabled={!reason || busy}
            onPress={() => {
              void submit();
            }}
          />
        </>
      )}
    </HubSheet>
  );
}
