/**
 * Report/block rendering, blocked-name masking, and Settings support email.
 */
import { createElement, type ReactElement, type ReactNode } from "react";
import { BLOCKED_PLAYER_NAME, getVisiblePlayerName } from "../../utils/moderation";
import { resetBlockedUsersForTests, setBlockedUserIds } from "../../utils/blockedUsers";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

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
  return node("button", props, props.children as ReactNode);
}
function TextInput(props: Props) {
  return node("textarea", { ...props, defaultValue: props.value }, null);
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
  TextInput,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform: { OS: "ios" },
  Linking: { openURL: async () => undefined },
  StyleSheet: { absoluteFillObject: {}, create: <T,>(styles: T) => styles },
};

let matchKind: "party" | "online" | null = "online";

const nodeModule: { prototype: { require: (this: unknown, id: string) => any } } = require("module");
const originalRequire = nodeModule.prototype.require;
nodeModule.prototype.require = function patchedRequire(this: unknown, id: string) {
  if (id === "react-native") return reactNative;
  if (id === "react-redux") {
    return {
      useSelector: (select: (state: { lobby: { matchKind: typeof matchKind; roomId: string } }) => unknown) =>
        select({ lobby: { matchKind, roomId: "room-1" } }),
    };
  }
  return originalRequire.call(this, id);
};

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

const USER_B = "22222222-2222-4222-8222-222222222222";

async function loadUi() {
  const card = await import("../online-hub/MatchmakingPlayerCard");
  const actions = await import("./PlayerModerationActions");
  const report = await import("./ReportPlayerSheet");
  const support = await import("../SupportContactRow");
  return {
    MatchmakingPlayerCard: card.MatchmakingPlayerCard,
    PlayerModerationActions: actions.PlayerModerationActions,
    ReportPlayerSheet: report.ReportPlayerSheet,
    SupportContactRow: support.SupportContactRow,
  };
}

void loadUi().then(({ MatchmakingPlayerCard, PlayerModerationActions, ReportPlayerSheet, SupportContactRow }) => {
  resetBlockedUsersForTests();
  setBlockedUserIds([USER_B]);

  const blockedName = getVisiblePlayerName(USER_B, "ToxicName", [USER_B]);
  const openName = getVisiblePlayerName("11111111-1111-4111-8111-111111111111", "Alex", [USER_B]);
  const blockedCard = renderToStaticMarkup(
    createElement(MatchmakingPlayerCard, { name: blockedName, isMe: false, isReady: true }),
  );
  const openCard = renderToStaticMarkup(
    createElement(MatchmakingPlayerCard, { name: openName, isMe: false, isReady: false }),
  );
  assert(blockedCard.includes(BLOCKED_PLAYER_NAME), "blocked player card shows Blocked player");
  assert(!blockedCard.includes("ToxicName"), "blocked player card hides the original name");
  assert(openCard.includes("Alex"), "unblocked player card keeps the display name");

  matchKind = "online";
  const onlineActions = renderToStaticMarkup(
    createElement(PlayerModerationActions, {
      userId: USER_B,
      displayName: "Alex",
      isSelf: false,
    }),
  );
  assert(onlineActions.includes("Report or block"), "online other players get report/block actions");

  const selfActions = renderToStaticMarkup(
    createElement(PlayerModerationActions, {
      userId: USER_B,
      displayName: "Me",
      isSelf: true,
    }),
  );
  assert(!selfActions.includes("Report or block"), "self has no report/block actions");

  matchKind = "party";
  const partyActions = renderToStaticMarkup(
    createElement(PlayerModerationActions, {
      userId: USER_B,
      displayName: "Pat",
      isSelf: false,
    }),
  );
  assert(!partyActions.includes("Report or block"), "party mode hides report/block actions");

  matchKind = "online";
  const missingId = renderToStaticMarkup(
    createElement(PlayerModerationActions, {
      userId: "",
      displayName: "NoId",
      isSelf: false,
    }),
  );
  assert(!missingId.includes("Report or block"), "players without a user id have no actions");

  const reportSheet = renderToStaticMarkup(
    createElement(ReportPlayerSheet, {
      visible: true,
      playerName: "Alex",
      reportedUserId: USER_B,
      matchId: null,
      onClose() {},
    }),
  );
  assert(reportSheet.includes("OFFENSIVE NAME"), "report sheet lists offensive name");
  assert(reportSheet.includes("CHEATING"), "report sheet lists cheating");
  assert(reportSheet.includes("HARASSMENT"), "report sheet lists harassment");
  assert(reportSheet.includes("OTHER"), "report sheet lists other");
  assert(reportSheet.includes("0/500"), "report sheet shows the note counter");
  assert(reportSheet.includes("SUBMIT REPORT"), "report sheet can submit");

  const support = renderToStaticMarkup(
    createElement(SupportContactRow, { email: "support@fizzbuzz.app" }),
  );
  assert(support.includes("Support / Contact"), "settings shows the support row");
  assert(support.includes("support@fizzbuzz.app"), "settings shows the support email");

  resetBlockedUsersForTests();
  console.log("moderation.host.test.ts passed");
});
