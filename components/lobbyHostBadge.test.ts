/**
 * The wait lobby reuses the chart's HOST pill, which hangs halfway above
 * its row. The player list clips overflow, so the scroll content has to
 * keep that overhang inside the list for the first row and for a host
 * further down.
 */
import { createElement, type ReactElement, type ReactNode } from "react";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

function node(tag: string, props: Props, children: ReactNode): ReactElement {
  const testID = props.testID;
  const style = props.style;
  const className = props.className;
  const contentContainerStyle = props.contentContainerStyle;
  return createElement(
    tag,
    {
      "data-testid": typeof testID === "string" ? testID : undefined,
      "data-style": style == null ? "" : JSON.stringify(style),
      "data-class": typeof className === "string" ? className : "",
      "data-content-style":
        contentContainerStyle == null ? "" : JSON.stringify(contentContainerStyle),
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

function ScrollView(props: Props) {
  return node("section", props, props.children as ReactNode);
}

function TouchableOpacity(props: Props) {
  return node("button", props, props.children as ReactNode);
}

class AnimatedValue {
  setValue(_value: number) {}
}

const reactNative = {
  Animated: {
    Value: AnimatedValue,
    View,
    sequence: () => ({ start() {} }),
    timing: () => ({}),
    spring: () => ({}),
  },
  Platform: {
    OS: "ios",
    select<T extends { ios?: unknown; default?: unknown }>(spec: T): unknown {
      return spec.ios ?? spec.default;
    },
  },
  StyleSheet: {
    absoluteFillObject: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },
    absoluteFill: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },
    create<T>(styles: T): T {
      return styles;
    },
  },
  ScrollView,
  Text,
  TouchableOpacity,
  View,
};

type LobbySeat = {
  id: string;
  name: string;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
};

const lobbyState: {
  playerName: string;
  players: LobbySeat[];
  roomId: string;
  gamePhase: string;
  theme: string;
  lobbyError: null;
} = {
  playerName: "Jim",
  players: [],
  roomId: "7FQ2",
  gamePhase: "lobby",
  theme: "light",
  lobbyError: null,
};

function stub(name: string) {
  return function Stub(props: Props) {
    return node("div", { ...props, testID: name }, props.children as ReactNode);
  };
}

const nodeModule: { prototype: { require: (this: unknown, id: string) => any } } =
  require("module");
const originalRequire = nodeModule.prototype.require;
nodeModule.prototype.require = function patchedRequire(this: unknown, id: string) {
  if (id === "react-native") return reactNative;
  if (id === "expo-router") {
    return { useRouter: () => ({ replace() {}, back() {} }) };
  }
  if (id === "@expo/vector-icons") return { Ionicons: () => null };
  if (id === "lottie-react-native") return { __esModule: true, default: () => null };
  if (id === "react-redux") {
    return {
      useDispatch: () => () => undefined,
      useSelector: (select: (state: { lobby: typeof lobbyState }) => unknown) =>
        select({ lobby: lobbyState }),
    };
  }
  if (id.includes("colyseusService")) {
    return { colyseusService: { sendReady() {}, disconnect() {} } };
  }
  if (id.includes("lobbySlice")) {
    return { clearLobbyError: () => ({ type: "lobby/clearLobbyError" }) };
  }
  if (
    id.includes("RoundsPicker") ||
    id.includes("SettingsDropdown") ||
    id.includes("RetroButton") ||
    id.includes("LobbyErrorBanner")
  ) {
    const exportName = id.includes("RoundsPicker")
      ? "RoundsPicker"
      : id.includes("SettingsDropdown")
        ? "SettingsDropdown"
        : id.includes("RetroButton")
          ? "RetroButton"
          : "LobbyErrorBanner";
    return { [exportName]: stub(exportName) };
  }
  if (id.includes("/utils/sound") || id.includes("\\utils\\sound")) {
    return { playCoinDropSound() {} };
  }
  return originalRequire.call(this, id);
};

function assert(condition: boolean, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function listTag(html: string): string {
  const marker = 'data-testid="lobby-player-list"';
  const at = html.indexOf(marker);
  assert(at >= 0, "lobby renders the player list");
  const tagStart = html.lastIndexOf("<section", at);
  const tagEnd = html.indexOf(">", at);
  return html.slice(tagStart, tagEnd);
}

function contentPadding(html: string): number {
  const tag = listTag(html);
  const match = tag.match(/data-content-style="([^"]*)"/);
  assert(match != null, "player list sets contentContainerStyle");
  const raw = match[1].replaceAll("&quot;", '"');
  const style = JSON.parse(raw) as { paddingTop?: number };
  assert(typeof style.paddingTop === "number", "player list content has paddingTop");
  return style.paddingTop;
}

/** End offset of the element whose opening tag contains `openAt`. */
function elementClosesAt(html: string, openAt: number, tagName: string): number {
  const tagStart = html.lastIndexOf(`<${tagName}`, openAt);
  let depth = 0;
  const rest = html.slice(tagStart);
  const tags = new RegExp(`</?${tagName}\\b[^>]*>`, "g");
  let match: RegExpExecArray | null;
  while ((match = tags.exec(rest))) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return tagStart + match.index + match[0].length;
  }
  return -1;
}

function listOwnsBadge(html: string, name: string): boolean {
  const listAt = html.indexOf('data-testid="lobby-player-list"');
  const badgeAt = html.indexOf(`data-testid="host-badge-${name}"`);
  if (listAt < 0 || badgeAt < 0) return false;
  const listClose = elementClosesAt(html, listAt, "section");
  return listAt < badgeAt && badgeAt < listClose;
}

function seat(name: string, isHost: boolean): LobbySeat {
  return {
    id: name.toLowerCase(),
    name,
    isHost,
    isReady: false,
    isConnected: true,
  };
}

async function main(): Promise<void> {
  const { default: LobbyScreen, LOBBY_PLAYER_LIST_TOP_PADDING, LOBBY_PLAYER_LIST_CONTENT_STYLE } =
    await import("../app/lobby");
  const { HOST_BADGE_STYLE } = await import("./RetroPlayerCard");

  // The pill lays out about 22px tall, so translateY -50% hangs 11px above the row.
  const HOST_PILL_OVERHANG = 11;
  assert(
    LOBBY_PLAYER_LIST_TOP_PADDING >= HOST_PILL_OVERHANG,
    "list padding clears the HOST pill overhang",
  );
  assertEqual(
    LOBBY_PLAYER_LIST_CONTENT_STYLE.paddingTop,
    LOBBY_PLAYER_LIST_TOP_PADDING,
    "content style uses the list padding",
  );
  assertEqual(HOST_BADGE_STYLE.top, 0, "pill still anchors to the row's top edge");
  assertEqual(
    HOST_BADGE_STYLE.transform[0]?.translateY,
    "-50%",
    "pill still hangs halfway above the row",
  );

  lobbyState.playerName = "Jim";
  lobbyState.players = [seat("Jim", true), seat("Eva", false), seat("Max", false)];
  const hostFirst = renderToStaticMarkup(createElement(LobbyScreen));
  const firstPadding = contentPadding(hostFirst);
  assertEqual(firstPadding, LOBBY_PLAYER_LIST_TOP_PADDING, "first-row host list padding");
  assert(listOwnsBadge(hostFirst, "Jim"), "HOST stays inside the scrolling list");
  assert(!hostFirst.includes("host-badge-Eva"), "only the host row gets the pill");

  const firstTag = listTag(hostFirst);
  assert(firstTag.includes('data-class="flex-1 mb-6 px-6"'), "list keeps its layout classes");
  assert(!firstTag.includes("overflow-visible"), "list does not disable clipping");
  assert(!firstTag.includes("overflow-hidden"), "list does not add another clip");

  lobbyState.players = [seat("Eva", false), seat("Max", false), seat("Jim", true)];
  const hostLast = renderToStaticMarkup(createElement(LobbyScreen));
  assertEqual(
    contentPadding(hostLast),
    LOBBY_PLAYER_LIST_TOP_PADDING,
    "later-row host keeps the same list padding",
  );
  assert(listOwnsBadge(hostLast, "Jim"), "HOST stays on Jim's row inside the list");
  assert(
    hostLast.indexOf("host-badge-Jim") > hostLast.indexOf("player-row-Eva"),
    "a later host is not painted on the first row",
  );

  lobbyState.playerName = "Eva";
  const guest = renderToStaticMarkup(createElement(LobbyScreen));
  assertEqual(
    contentPadding(guest),
    LOBBY_PLAYER_LIST_TOP_PADDING,
    "a non-host sees the same list padding",
  );
  assert(listOwnsBadge(guest, "Jim"), "a non-host still sees the HOST pill in the list");

  console.log("lobby host badge clearance: ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
