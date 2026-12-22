/**
 * Practice Mode list layout: compact yellow buttons, clip padding on every
 * side of the ScrollView, and a HOME footer that does not cover the last game.
 */
import { createElement, type ReactElement, type ReactNode } from "react";
import {
  PRACTICE_LIST_CONTENT_STYLE,
  PRACTICE_LIST_FACE_HEIGHT,
  PRACTICE_LIST_FONT_SIZE,
  PRACTICE_LIST_FOOTER_GAP,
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
    return { useRouter: () => ({ replace() {}, back() {}, push() {} }) };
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

  const listAt = html.indexOf('data-testid="practice-game-list"');
  const listClose = elementClosesAt(html, listAt, "section");
  const homeAt = html.indexOf('data-title="HOME"');
  const lastGameAt = html.indexOf('data-title="STAKE YOUR CLAIM"');
  const firstGameAt = html.indexOf('data-title="TAPPING RACE"');
  assert(firstGameAt > listAt && firstGameAt < listClose, "first game stays inside the list");
  assert(lastGameAt > listAt && lastGameAt < listClose, "last game stays inside the list");
  assert(homeAt > listClose, "HOME sits below the scrolling list");
  assert(html.includes('data-testid="practice-home-footer"'), "HOME has a footer container");

  const footerAt = html.indexOf('data-testid="practice-home-footer"');
  const footerTagStart = html.lastIndexOf("<div", footerAt);
  const footerTagEnd = html.indexOf(">", footerAt);
  const footerTag = html.slice(footerTagStart, footerTagEnd);
  const footerStyleMatch = footerTag.match(/data-style="([^"]*)"/);
  assert(footerStyleMatch != null, "footer sets a style");
  const footerStyle = JSON.parse(footerStyleMatch[1].replaceAll("&quot;", '"')) as {
    paddingTop?: number;
  };
  assertEqual(footerStyle.paddingTop, PRACTICE_LIST_FOOTER_GAP, "footer gap above HOME");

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
