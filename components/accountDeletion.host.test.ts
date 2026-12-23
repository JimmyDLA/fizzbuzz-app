/**
 * Settings Privacy Policy / Account Deletion links and the Delete Account flow.
 */
import { createElement, type ReactElement, type ReactNode } from "react";
import {
  ACCOUNT_DELETED_MESSAGE,
  DELETE_ACCOUNT_CONFIRM_LABEL,
  DELETE_ACCOUNT_EXPLANATION,
  DELETE_ACCOUNT_LABEL,
  DELETE_ACCOUNT_SERVER_MESSAGE,
  AccountDeletionError,
} from "../utils/accountDeletion";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

type PressHandler = { label: string; onPress: () => void };

const presses: PressHandler[] = [];
const openedUrls: string[] = [];

function node(tag: string, props: Props, children: ReactNode): ReactElement {
  return createElement(
    tag,
    {
      "data-testid": typeof props.testID === "string" ? props.testID : undefined,
      "aria-label": typeof props.accessibilityLabel === "string" ? props.accessibilityLabel : undefined,
    },
    children as ReactNode,
  );
}

function View(props: Props) {
  return node("div", props, props.children as ReactNode);
}
function Text(props: Props) {
  return node("span", props, props.children as ReactNode);
}
function Pressable(props: Props) {
  const label =
    typeof props.accessibilityLabel === "string"
      ? props.accessibilityLabel
      : typeof props.children === "string"
        ? props.children
        : "";
  if (typeof props.onPress === "function") {
    presses.push({ label, onPress: props.onPress as () => void });
  }
  return node("button", props, props.children as ReactNode);
}
function Modal(props: Props) {
  return props.visible ? node("div", props, props.children as ReactNode) : null;
}
function ScrollView(props: Props) {
  return node("section", props, props.children as ReactNode);
}
function KeyboardAvoidingView(props: Props) {
  return node("div", props, props.children as ReactNode);
}

const reactNative = {
  Text,
  View,
  Pressable,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform: { OS: "ios" },
  Linking: {
    openURL: async (url: string) => {
      openedUrls.push(url);
    },
  },
  StyleSheet: { absoluteFillObject: {}, create: <T,>(styles: T) => styles },
};

const sessionListeners = new Set<() => void>();
let sessionSnapshot: { token: string; user: { id: string; email: string | null; provider: "email" } } | null =
  null;

const nodeModule: { prototype: { require: (this: unknown, id: string) => any } } = require("module");
const originalRequire = nodeModule.prototype.require;
nodeModule.prototype.require = function patchedRequire(this: unknown, id: string) {
  if (id === "react-native") return reactNative;
  if (id === "expo-router") {
    return {
      useRouter: () => ({ replace() {} }),
      usePathname: () => "/single/home",
    };
  }
  if (id === "react-redux") {
    return {
      useDispatch: () => () => undefined,
      useSelector: (select: (state: { lobby: { matchKind: "online" } }) => unknown) =>
        select({ lobby: { matchKind: "online" } }),
    };
  }
  if (id.includes("authSession")) {
    return {
      authSession: {
        getSnapshot: () => sessionSnapshot,
        subscribe: (listener: () => void) => {
          sessionListeners.add(listener);
          return () => sessionListeners.delete(listener);
        },
        hydrate: async () => sessionSnapshot,
        signOut: async () => "/single",
      },
    };
  }
  if (id.includes("lobbySlice")) {
    return { pushOnlineToast: (message: string) => ({ type: "lobby/pushOnlineToast", payload: message }) };
  }
  return originalRequire.call(this, id);
};

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

function render(element: ReactElement): string {
  presses.length = 0;
  return renderToStaticMarkup(element);
}

function press(label: string): void {
  const handler = [...presses].reverse().find((entry) => entry.label === label);
  if (!handler) throw new Error(`missing press handler for ${label}`);
  handler.onPress();
}

async function flush(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

async function loadUi() {
  const section = await import("./SettingsAccountSection");
  const sheet = await import("./DeleteAccountSheet");
  return {
    SettingsAccountSection: section.SettingsAccountSection,
    DeleteAccountSheet: sheet.DeleteAccountSheet,
  };
}

void loadUi().then(async ({ SettingsAccountSection, DeleteAccountSheet }) => {
  const signedOut = render(
    createElement(    SettingsAccountSection, {
      signedIn: false,
      httpUrl: "https://play.example.com",
      privacyUrl: "",
      accountDeletionUrl: "",
      openUrl: (url: string) => {
        openedUrls.push(url);
      },
    }),
  );
  assert(signedOut.includes("Privacy Policy"), "settings shows Privacy Policy");
  assert(signedOut.includes("Account Deletion"), "settings shows Account Deletion");
  assert(!signedOut.includes(DELETE_ACCOUNT_LABEL), "delete account is hidden when signed out");
  assert(!signedOut.includes(DELETE_ACCOUNT_CONFIRM_LABEL), "confirmation stays closed when signed out");

  press("Privacy Policy");
  press("Account Deletion");
  await flush();
  assert(openedUrls.includes("https://play.example.com/privacy"), "privacy link opens the server privacy page");
  assert(
    openedUrls.includes("https://play.example.com/account-deletion"),
    "account deletion link opens the server deletion page",
  );

  openedUrls.length = 0;
  render(
    createElement(SettingsAccountSection, {
      signedIn: false,
      httpUrl: "https://play.example.com",
      privacyUrl: "https://legal.example.com/privacy",
      accountDeletionUrl: "https://legal.example.com/account-deletion",
      openUrl: (url: string) => {
        openedUrls.push(url);
      },
    }),
  );
  press("Privacy Policy");
  press("Account Deletion");
  await flush();
  assert(openedUrls.includes("https://legal.example.com/privacy"), "privacy override url is opened");
  assert(
    openedUrls.includes("https://legal.example.com/account-deletion"),
    "account deletion override url is opened",
  );

  let deleteCalls = 0;
  let signOutCalls = 0;
  let cleared = 0;
  const signedIn = render(
    createElement(SettingsAccountSection, {
      signedIn: true,
      httpUrl: "https://play.example.com",
      deleteAccount: async () => {
        deleteCalls += 1;
        return { deleted: true as const, appleRevoked: false };
      },
      signOut: async () => {
        signOutCalls += 1;
      },
      clearLocalOnlineState: () => {
        cleared += 1;
      },
      disconnectOnline: () => undefined,
    }),
  );
  assert(signedIn.includes(DELETE_ACCOUNT_LABEL), "delete account is shown when signed in");
  assert(!signedIn.includes(DELETE_ACCOUNT_CONFIRM_LABEL), "delete account still requires confirmation");
  press(DELETE_ACCOUNT_LABEL);
  await flush();
  assert(deleteCalls === 0, "opening delete account does not call the API");
  assert(signOutCalls === 0, "opening delete account does not sign out");

  const confirming = render(
    createElement(SettingsAccountSection, {
      signedIn: true,
      initialConfirmOpen: true,
      httpUrl: "https://play.example.com",
      deleteAccount: async () => {
        deleteCalls += 1;
        return { deleted: true as const, appleRevoked: false };
      },
      signOut: async () => {
        signOutCalls += 1;
      },
      clearLocalOnlineState: () => {
        cleared += 1;
      },
      disconnectOnline: () => undefined,
      onDeleted() {},
    }),
  );
  assert(confirming.includes("DELETE ACCOUNT"), "confirmation dialog is titled");
  assert(confirming.includes(DELETE_ACCOUNT_EXPLANATION), "confirmation explains what is deleted");
  assert(confirming.includes("CANCEL"), "confirmation has cancel");
  assert(confirming.includes(DELETE_ACCOUNT_CONFIRM_LABEL), "confirmation requires an explicit confirm tap");
  press("CANCEL");
  await flush();
  assert(deleteCalls === 0, "cancel does not call deleteAccount");

  press(DELETE_ACCOUNT_CONFIRM_LABEL);
  await flush();
  assert(deleteCalls === 1, "confirm invokes deleteAccount");
  assert(signOutCalls === 1, "confirm signs out locally");
  assert(cleared === 1, "confirm clears local online state");

  const failed = render(
    createElement(SettingsAccountSection, {
      signedIn: true,
      initialConfirmOpen: true,
      deleteAccount: async () => {
        throw new AccountDeletionError("SERVER", DELETE_ACCOUNT_SERVER_MESSAGE, 503);
      },
      signOut: async () => {
        signOutCalls += 1;
      },
      clearLocalOnlineState: () => {
        cleared += 1;
      },
      disconnectOnline: () => undefined,
    }),
  );
  assert(failed.includes(DELETE_ACCOUNT_CONFIRM_LABEL), "failed flow still shows confirm");
  press(DELETE_ACCOUNT_CONFIRM_LABEL);
  await flush();
  assert(signOutCalls === 1, "failed deletion does not sign out");
  assert(cleared === 1, "failed deletion does not clear local state");

  const errorSheet = render(
    createElement(DeleteAccountSheet, {
      visible: true,
      error: DELETE_ACCOUNT_SERVER_MESSAGE,
      onConfirm() {},
      onCancel() {},
    }),
  );
  assert(errorSheet.includes(DELETE_ACCOUNT_SERVER_MESSAGE), "confirmation displays the deletion error");
  assert(errorSheet.includes("CANCEL"), "error state can still be dismissed");
  assert(errorSheet.includes(DELETE_ACCOUNT_CONFIRM_LABEL), "error state can retry");

  const successSheet = render(
    createElement(DeleteAccountSheet, {
      visible: true,
      success: true,
      onConfirm() {},
      onCancel() {},
      onDone() {},
    }),
  );
  assert(successSheet.includes(ACCOUNT_DELETED_MESSAGE), "success confirmation is shown");

  console.log("accountDeletion.host.test.ts passed");
});
