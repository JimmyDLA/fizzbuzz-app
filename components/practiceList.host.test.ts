/**
 * Practice Mode list layout: compact yellow buttons, clip padding on every
 * side of the ScrollView, a top-left header back button, and no bottom HOME.
 */
import { readFileSync } from "node:fs";
import { createElement, type ReactElement, type ReactNode } from "react";
import { join } from "node:path";
import {
  PRACTICE_HEADER_BUTTON_SIZE,
  PRACTICE_LIST_CONTENT_STYLE,
  PRACTICE_LIST_FACE_HEIGHT,
  PRACTICE_LIST_FONT_SIZE,
} from "../utils/practiceListLayout";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

function node(tag: string, props: Props, children: ReactNode): ReactElement {
  const testID = props.testID;
  const style = props.style;
  const contentContainerStyle = props.contentContainerStyle;
  return createElement(
    tag,
    {
      "data-testid": typeof testID === "string" ? testID : undefined,
      "data-style": style == null ? "" : JSON.stringify(style),
      "data-content-style":
        contentContainerStyle == null ? "" : JSON.stringify(contentContainerStyle),
      "data-title": typeof props.title === "string" ? props.title : undefined,
      "data-size": typeof props.size === "string" ? props.size : undefined,
      "data-face-height":
        typeof props.faceHeight === "number" ? String(props.faceHeight) : undefined,
      "data-font-size":
        typeof props.titleFontSize === "number" ? String(props.titleFontSize) : undefined,
      "data-icon": typeof props.icon === "string" ? props.icon : undefined,
      "aria-label":
        typeof props.accessibilityLabel === "string" ? props.accessibilityLabel : undefined,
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

const reactNative = {
  ScrollView,
  Text,
  View,
  StyleSheet: {
    absoluteFillObject: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
    create<T>(styles: T): T {
      return styles;
    },
  },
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
    return { useRouter: () => ({ replace() {}, back() {}, push() {}, canGoBack: () => false }) };
  }
  if (id === "react-native-safe-area-context") {
    return { SafeAreaView: stub("SafeAreaView") };
  }
  if (id === "react-redux") {
    return {
      useDispatch: () => () => undefined,
      useSelector: (select: (state: { lobby: { playerName: string } }) => unknown) =>
        select({ lobby: { playerName: "Jim" } }),
    };
  }
  if (id.includes("PracticeModal")) return { PracticeModal: stub("PracticeModal") };
  if (id.includes("RetroButton")) {
    return {
      RetroButton: function RetroButton(props: Props) {
        return node("button", props, props.title as ReactNode);
      },
    };
  }
  if (id.includes("RetroIconButton")) {
    return {
      RetroIconButton: function RetroIconButton(props: Props) {
        return node("button", props, props.accessibilityLabel as ReactNode);
      },
    };
  }
  if (id.includes("useScreenBack")) {
    return { useScreenBack: () => () => undefined };
  }
  if (id.includes("HubBackdrop")) return { HubBackdrop: stub("HubBackdrop") };
  if (id.includes("useOnlineHub")) {
    return {
      useOnlineHub: () => ({
        profile: { display_name: "Jim" },
        session: { user: { email: "jim@example.com" } },
      }),
    };
  }
  if (id.includes("lobbySlice")) {
    return { setPlayerName: () => ({ type: "lobby/setPlayerName" }) };
  }
  return originalRequire.call(this, id);
};

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function listTag(html: string): string {
  const marker = 'data-testid="practice-game-list"';
  const at = html.indexOf(marker);
  assert(at >= 0, "practice renders the mini-game list");
  const tagStart = html.lastIndexOf("<section", at);
  const tagEnd = html.indexOf(">", at);
  return html.slice(tagStart, tagEnd);
}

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

function styleOf(html: string, testID: string): Record<string, unknown> {
  const marker = `data-testid="${testID}"`;
  const at = html.indexOf(marker);
  assert(at >= 0, `${testID} is rendered`);
  const tagStart = html.lastIndexOf("<", at);
  const tagEnd = html.indexOf(">", at);
  const tag = html.slice(tagStart, tagEnd);
  const match = tag.match(/data-style="([^"]*)"/);
  assert(match != null, `${testID} carries its style`);
  return JSON.parse(match[1].replaceAll("&quot;", '"')) as Record<string, unknown>;
}

async function main(): Promise<void> {
  const { default: SinglePracticeScreen } = await import("../app/single/practice");
  const html = renderToStaticMarkup(createElement(SinglePracticeScreen));

  const tag = listTag(html);
  const match = tag.match(/data-content-style="([^"]*)"/);
  assert(match != null, "practice list sets contentContainerStyle");
  const style = JSON.parse(match[1].replaceAll("&quot;", '"')) as {
    paddingTop?: number;
    paddingBottom?: number;
    paddingLeft?: number;
    paddingRight?: number;
  };
  assertEqual(style.paddingTop, PRACTICE_LIST_CONTENT_STYLE.paddingTop, "list paddingTop");
  assertEqual(style.paddingBottom, PRACTICE_LIST_CONTENT_STYLE.paddingBottom, "list paddingBottom");
  assertEqual(style.paddingLeft, PRACTICE_LIST_CONTENT_STYLE.paddingLeft, "list paddingLeft");
  assertEqual(style.paddingRight, PRACTICE_LIST_CONTENT_STYLE.paddingRight, "list paddingRight");

  const headerAt = html.indexOf('data-testid="practice-header"');
  const backAt = html.indexOf('data-testid="practice-back-button"');
  const spacerAt = html.indexOf('data-testid="practice-header-spacer"');
  const titleAt = html.indexOf(">PRACTICE<");
  const subtitleAt = html.indexOf("Try a mini-game solo while you wait for a match.");
  const listAt = html.indexOf('data-testid="practice-game-list"');
  const listClose = elementClosesAt(html, listAt, "section");
  const lastGameAt = html.indexOf('data-title="STAKE YOUR CLAIM"');
  const firstGameAt = html.indexOf('data-title="TAPPING RACE"');

  assert(headerAt >= 0, "practice renders a header row");
  assert(backAt > headerAt, "header includes the top-left back button");
  assert(html.includes('data-icon="chevron-back"'), "back button uses the chevron-back icon");
  assert(html.includes('aria-label="Back"'), "back button is labeled Back");
  assert(titleAt > backAt, "PRACTICE title sits after the back button");
  assert(spacerAt > titleAt, "header keeps a right-side spacer after PRACTICE");
  assert(subtitleAt > spacerAt, "subtitle stays below the header");
  assert(listAt > subtitleAt, "mini-game list starts below the subtitle");

  const headerStyle = styleOf(html, "practice-header");
  assertEqual(headerStyle.flexDirection, "row", "header lays out as a row");
  const spacerStyle = styleOf(html, "practice-header-spacer");
  assertEqual(spacerStyle.width, PRACTICE_HEADER_BUTTON_SIZE, "spacer matches the back button width");
  assertEqual(spacerStyle.height, PRACTICE_HEADER_BUTTON_SIZE, "spacer matches the back button height");

  assert(firstGameAt > listAt && firstGameAt < listClose, "first game stays inside the list");
  assert(lastGameAt > listAt && lastGameAt < listClose, "last game stays inside the list");
  assert(!html.includes('data-title="HOME"'), "bottom HOME button is gone");
  assert(!html.includes('data-testid="practice-home-footer"'), "HOME footer is gone");
  const afterList = html.slice(listClose);
  assert(!afterList.includes("HOME"), "nothing below the list is a HOME control");
  assert(!afterList.includes("<button"), "no footer button sits below the scrolling list");

  const practiceSource = readFileSync(join(process.cwd(), "app/single/practice.tsx"), "utf8");
  assert(
    practiceSource.includes("useScreenBack(MODE_SELECT_ROUTE)"),
    "back uses the shared safe-back helper with Mode Select as the fallback",
  );
  assert(!practiceSource.includes('title="HOME"'), "practice source no longer renders HOME");

  const firstButtonStart = html.lastIndexOf("<button", firstGameAt);
  const firstButtonEnd = html.indexOf(">", firstGameAt);
  const firstButton = html.slice(firstButtonStart, firstButtonEnd);
  assert(firstButton.includes('data-size="sm"'), "practice games use the compact sm button");
  assert(
    firstButton.includes(`data-face-height="${PRACTICE_LIST_FACE_HEIGHT}"`),
    "practice games use the compact face height",
  );
  assert(
    firstButton.includes(`data-font-size="${PRACTICE_LIST_FONT_SIZE}"`),
    "practice games use the compact label size",
  );
  assert(!html.includes("HardShadow"), "practice list does not wrap buttons in a second shadow");

  console.log("practice list host layout: ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
