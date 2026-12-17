import { useRouter } from "expo-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import { useSelector } from "react-redux";
import { PartyScreen } from "../../components/PartyScreen";
import { RetroButton } from "../../components/RetroButton";
import { useScreenBack } from "../../hooks/useScreenBack";
import { authSession } from "../../store/authSession";
import { RootState } from "../../store/store";
import { MODE_SELECT_ROUTE } from "../../utils/modeSelect";
import { singleHomeModel } from "../../utils/singlePlayerAuth";

export default function SinglePlayerHomeScreen() {
  const router = useRouter();
  const onBack = useScreenBack(MODE_SELECT_ROUTE, "replace");
  const session = useSyncExternalStore(
    authSession.subscribe,
    authSession.getSnapshot,
    authSession.getSnapshot,
  );
  const [busy, setBusy] = useState(false);
  const theme = useSelector((state: RootState) => state.lobby.theme);

  useEffect(() => {
    let active = true;
    void authSession.hydrate().then((next) => {
      if (!active) return;
      if (!next) router.replace("/single" as never);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    const next = await authSession.signOut();
    router.replace(next as never);
  };

  if (!session) {
    return <View className={`flex-1 ${theme === "dark" ? "bg-zinc-950" : "bg-amber-50"}`} />;
  }

  const model = singleHomeModel(session.user);

  return (
    <PartyScreen
      pill={model.pill}
      hero="signin"
      showBack
      onBack={onBack}
      backLabel="Back to mode select"
      scroll
    >
      <Text className="text-black text-center font-black uppercase" style={{ fontSize: 20, letterSpacing: 0.6 }}>
        {model.title}
      </Text>
      <Text
        className="text-black text-center font-semibold"
        style={{ fontSize: 14, opacity: 0.8, marginTop: 8, marginBottom: 16 }}
      >
        {model.body}
      </Text>
      <View
        className="bg-white border-4 border-black rounded-2xl px-4 py-3 mb-4"
        accessibilityLabel={`Signed in as ${model.account.email} with ${model.account.providerLabel}`}
      >
        <Text className="text-black font-black text-xs uppercase tracking-widest">Account</Text>
        <Text className="text-black font-black text-base mt-1">{model.account.email}</Text>
        <Text className="text-black font-semibold text-sm mt-1">
          {`Signed in with ${model.account.providerLabel}`}
        </Text>
      </View>
      <RetroButton
        title={model.signOutTitle}
        variant="danger"
        labelColorClass="text-black"
        loading={busy}
        disabled={busy}
        onPress={() => {
          void signOut();
        }}
      />
    </PartyScreen>
  );
}
