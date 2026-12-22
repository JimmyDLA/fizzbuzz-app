/**
 * AUTO-JOIN OR HOST must sit in a top flex row, never absolutely over MATCHMAKE.
 * Run via `npm test`.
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
  return createElement(
    tag,
    {
      "data-testid": typeof testID === "string" ? testID : undefined,
      "data-style": style == null ? "" : JSON.stringify(style),
      "data-class": typeof className === "string" ? className : "",
      "aria-label": typeof props.accessibilityLabel === "string" ? props.accessibilityLabel : undefined,
      disabled: props.disabled === true ? true : undefined,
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

function TouchableOpacity(props: Props) {
  return node("button", props, props.children as ReactNode);
}

const reactNative = {
  Text,
  View,
  TouchableOpacity,
};

const nodeModule: { prototype: { require: (this: unknown, id: string) => any } } = require("module");
const originalRequire = nodeModule.prototype.require;
nodeModule.prototype.require = function patchedRequire(this: unknown, id: string) {
  if (id === "react-native") return reactNative;
  if (id === "expo-haptics") {
    return { impactAsync: async () => undefined, ImpactFeedbackStyle: { Medium: "medium" } };
  }
  if (id.includes("/hooks/useClickSound") || id.includes("\\hooks\\useClickSound")) {
    return { useClickSound: () => () => undefined };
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

function styleOf(html: string, testID: string): Record<string, unknown> {
  const marker = `data-testid="${testID}"`;
  const at = html.indexOf(marker);
  assert(at >= 0, `${testID} is rendered`);
  const tagStart = html.lastIndexOf("<", at);
  const tagEnd = html.indexOf(">", at);
  const tag = html.slice(tagStart, tagEnd);
  const match = tag.match(/data-style="([^"]*)"/);
  assert(match != null, `${testID} carries its style`);
  const raw = match[1].replaceAll("&quot;", '"');
  return JSON.parse(raw) as Record<string, unknown>;
}

function elementClosesAt(html: string, openAt: number): number {
  const tagStart = html.lastIndexOf("<div", openAt);
  let depth = 0;
  const rest = html.slice(tagStart);
  const tags = /<\/?div\b[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = tags.exec(rest))) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return tagStart + match.index + match[0].length;
  }
  return -1;
}

function assertBadgeDoesNotCoverTitle(html: string, label: string): void {
  assert(html.includes("AUTO-JOIN OR HOST"), `${label} renders the AUTO-JOIN OR HOST badge`);
  assert(html.includes("MATCHMAKE"), `${label} renders MATCHMAKE`);

  const badgeRowAt = html.indexOf('data-testid="matchmake-badge-row"');
  const badgeAt = html.indexOf('data-testid="matchmake-badge"');
  const titleAt = html.indexOf('data-testid="matchmake-title"');
  const subtitleAt = html.indexOf('data-testid="matchmake-subtitle"');
  assert(badgeRowAt >= 0 && badgeAt >= 0 && titleAt >= 0 && subtitleAt >= 0, `${label} renders badge row, title, and subtitle`);

  const badgeRowClose = elementClosesAt(html, badgeRowAt);
  assert(badgeRowAt < badgeAt && badgeAt < badgeRowClose, `${label} badge lives inside the top row`);
  assert(badgeRowClose < titleAt, `${label} MATCHMAKE starts after the badge row closes`);
  assert(titleAt < subtitleAt, `${label} subtitle stays below MATCHMAKE`);

  const badgeStyle = styleOf(html, "matchmake-badge");
  const badgeRowStyle = styleOf(html, "matchmake-badge-row");
  const titleStyle = styleOf(html, "matchmake-title");
  const subtitleStyle = styleOf(html, "matchmake-subtitle");

  assert(badgeStyle.position !== "absolute", `${label} badge is not absolutely positioned`);
  assert(badgeRowStyle.position !== "absolute", `${label} badge row is not absolutely positioned`);
  assertEqual(badgeRowStyle.flexDirection, "row", `${label} badge row is a flex row`);
  assertEqual(badgeRowStyle.justifyContent, "flex-end", `${label} badge row pins the pill to the right`);
  assertEqual(badgeRowStyle.width, "100%", `${label} badge row spans the card`);
  assertEqual(titleStyle.textAlign, "center", `${label} MATCHMAKE stays centered`);
  assertEqual(subtitleStyle.textAlign, "center", `${label} subtitle stays centered`);
}

async function loadButton() {
  return import("./MatchmakeButton");
}

void loadButton().then(({ MatchmakeButton, MATCHMAKE_BADGE_STYLE, MATCHMAKE_BADGE_ROW_STYLE }) => {
  assert(
    !("position" in MATCHMAKE_BADGE_STYLE) || MATCHMAKE_BADGE_STYLE.position !== "absolute",
    "exported badge style is not absolute",
  );
  assertEqual(MATCHMAKE_BADGE_ROW_STYLE.flexDirection, "row", "exported badge row is a flex row");
  assertEqual(MATCHMAKE_BADGE_ROW_STYLE.justifyContent, "flex-end", "exported badge row is right-aligned");

  const online = renderToStaticMarkup(createElement(MatchmakeButton, { online: true, onPress() {} }));
  assertBadgeDoesNotCoverTitle(online, "online");
  assert(online.includes("PLAY WITH ANYONE ONLINE · 3–12 PLAYERS"), "online subtitle is the public match copy");

  const offline = renderToStaticMarkup(createElement(MatchmakeButton, { online: false, onPress() {} }));
  assertBadgeDoesNotCoverTitle(offline, "offline");
  assert(offline.includes("NO CONNECTION"), "offline subtitle is NO CONNECTION");
  assert(
    JSON.stringify(styleOf(online, "matchmake-badge")) === JSON.stringify(styleOf(offline, "matchmake-badge")),
    "offline state keeps the same in-flow badge layout",
  );
  assert(
    JSON.stringify(styleOf(online, "matchmake-badge-row")) === JSON.stringify(styleOf(offline, "matchmake-badge-row")),
    "offline state keeps the same badge row layout",
  );

  console.log("MatchmakeButton.host.test.ts passed");
});
