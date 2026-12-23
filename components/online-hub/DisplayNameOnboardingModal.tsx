import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { getServerHttpUrl } from "../../utils/appServerUrl";
import { validateDisplayName } from "../../utils/displayName";
import { HardShadow, HUB_CYAN } from "./chrome";
import { DisplayNameForm } from "./DisplayNameForm";
import { SheetAction } from "./HubSheet";

export function DisplayNameOnboardingModal({
  visible,
  initialName,
  busy,
  onSave,
}: {
  visible: boolean;
  initialName: string;
  busy: boolean;
  onSave: (displayName: string) => Promise<void>;
}) {
  const hub = useHubTheme();
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(initialName);
      setError(null);
    }
  }, [initialName, visible]);

  const save = async () => {
    if (saving || busy) return;
    setSaving(true);
    setError(null);
    try {
      const result = await validateDisplayName(value, { httpUrl: getServerHttpUrl() });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      await onSave(result.displayName);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not save display name.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={() => undefined}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", paddingHorizontal: 20 }}
      >
        <HardShadow offset={6} radius={24}>
          <View
            style={{
              backgroundColor: hub.sheet,
              borderWidth: 3,
              borderColor: hub.border,
              borderRadius: 24,
              overflow: "hidden",
            }}
          >
            <View style={{ backgroundColor: HUB_CYAN, borderBottomWidth: 3, borderBottomColor: hub.border, padding: 16 }}>
              <Text className="text-black font-black uppercase" style={{ fontSize: 20, letterSpacing: 0.5 }}>
                Pick Your Display Name
              </Text>
            </View>
            <View style={{ padding: 16 }}>
              <DisplayNameForm value={value} onChange={setValue} error={error} disabled={saving || busy} />
              <SheetAction
                label={saving || busy ? "SAVING…" : "SAVE"}
                disabled={saving || busy}
                onPress={() => {
                  void save();
                }}
              />
            </View>
          </View>
        </HardShadow>
      </KeyboardAvoidingView>
    </Modal>
  );
}
