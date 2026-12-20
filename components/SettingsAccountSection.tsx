import { usePathname, useRouter } from "expo-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useDispatch, useSelector } from "react-redux";
import { authSession } from "../store/authSession";
import { pushOnlineToast } from "../store/lobbySlice";
import { RootState } from "../store/store";
import {
  ACCOUNT_DELETION_LINK_LABEL,
  DELETE_ACCOUNT_LABEL,
  PRIVACY_POLICY_LABEL,
  completeAccountDeletion,
  openAccountDeletionPage,
  openPrivacyPolicy,
  showsDeleteAccount,
  type AccountDeletionRequestOptions,
  type CompleteAccountDeletionInput,
  type DeleteAccountResult,
  type OpenLegalPageOptions,
} from "../utils/accountDeletion";
import { DeleteAccountSheet } from "./DeleteAccountSheet";
import { SettingsLinkRow } from "./SettingsLinkRow";

export function SettingsAccountSection({
  isDark = false,
  signedIn,
  initialConfirmOpen = false,
  httpUrl,
  privacyUrl,
  accountDeletionUrl,
  openUrl,
  deleteAccount,
  signOut,
  clearLocalOnlineState,
  disconnectOnline,
  onDeleted,
}: {
  isDark?: boolean;
  signedIn?: boolean;
  initialConfirmOpen?: boolean;
  httpUrl?: string | null;
  privacyUrl?: string | null;
  accountDeletionUrl?: string | null;
  openUrl?: OpenLegalPageOptions["openUrl"];
  deleteAccount?: (options?: AccountDeletionRequestOptions) => Promise<DeleteAccountResult>;
  signOut?: CompleteAccountDeletionInput["signOut"];
  clearLocalOnlineState?: CompleteAccountDeletionInput["clearLocalOnlineState"];
  disconnectOnline?: CompleteAccountDeletionInput["disconnectOnline"];
  onDeleted?: (nextRoute: string | null) => void;
}) {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const matchKind = useSelector((state: RootState) => state.lobby.matchKind);
  const session = useSyncExternalStore(authSession.subscribe, authSession.getSnapshot, authSession.getSnapshot);
  const isSignedIn = signedIn ?? Boolean(session);

  const [confirmOpen, setConfirmOpen] = useState(initialConfirmOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [nextRoute, setNextRoute] = useState<string | null>(null);

  useEffect(() => {
    void authSession.hydrate();
  }, []);

  const legalOptions: OpenLegalPageOptions = {
    httpUrl,
    openUrl,
  };

  const openPrivacy = () => {
    void openPrivacyPolicy({ ...legalOptions, configuredUrl: privacyUrl }).catch(() => undefined);
  };

  const openDeletionPage = () => {
    void openAccountDeletionPage({ ...legalOptions, configuredUrl: accountDeletionUrl }).catch(() => undefined);
  };

  const closeConfirm = () => {
    if (busy) return;
    setConfirmOpen(false);
    setError(null);
    setSuccess(false);
  };

  const finishDeletion = () => {
    setConfirmOpen(false);
    setBusy(false);
    setError(null);
    setSuccess(false);
    dispatch(pushOnlineToast("Your account was deleted."));
    if (onDeleted) {
      onDeleted(nextRoute);
      return;
    }
    if (nextRoute) router.replace(nextRoute as never);
  };

  const confirmDelete = async () => {
    if (busy || success) return;
    setBusy(true);
    setError(null);
    const result = await completeAccountDeletion({
      confirmed: true,
      pathname,
      matchKind,
      deleteAccount,
      signOut,
      clearLocalOnlineState,
      disconnectOnline,
    });
    if (!result.ok) {
      setBusy(false);
      if (result.reason === "error") setError(result.message);
      return;
    }
    setBusy(false);
    setSuccess(true);
    setNextRoute(result.nextRoute);
  };

  return (
    <>
      <SettingsLinkRow
        label={PRIVACY_POLICY_LABEL}
        isDark={isDark}
        onPress={openPrivacy}
      />
      <SettingsLinkRow
        label={ACCOUNT_DELETION_LINK_LABEL}
        isDark={isDark}
        onPress={openDeletionPage}
      />
      {showsDeleteAccount(isSignedIn) ? (
        <SettingsLinkRow
          label={DELETE_ACCOUNT_LABEL}
          accessibilityLabel={DELETE_ACCOUNT_LABEL}
          isDark={isDark}
          destructive
          onPress={() => {
            setError(null);
            setSuccess(false);
            setConfirmOpen(true);
          }}
        />
      ) : null}
      <DeleteAccountSheet
        visible={confirmOpen}
        busy={busy}
        error={error}
        success={success}
        onConfirm={() => {
          void confirmDelete();
        }}
        onCancel={closeConfirm}
        onDone={finishDeletion}
      />
    </>
  );
}
