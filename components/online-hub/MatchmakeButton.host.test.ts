/**
 * AUTO-JOIN OR HOST perches on the Matchmake card's top-right border.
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
  if (id === "react-redux") {
    return {
      useSelector: (select: (state: { lobby: { theme: "light" } }) => unknown) =>
        select({ lobby: { theme: "light" } }),
    };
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

function flattenStyle(style: unknown): Record<string, unknown> {
  if (style == null) return {};
  if (Array.isArray(style)) {
    return style.reduce<Record<string, unknown>>((acc, part) => ({ ...acc, ...flattenStyle(part) }), {});
  }
  if (typeof style === "object") return { ...(style as Record<string, unknown>) };
  return {};
}

function assertPerchedBadge(html: string, label: string): void {
  assert(html.includes("AUTO-JOIN OR HOST"), `${label} renders the AUTO-JOIN OR HOST badge`);
  assert(html.includes("MATCHMAKE"), `${label} renders MATCHMAKE`);
  assert(!html.includes('data-testid="matchmake-badge-row"'), `${label} has no in-flow badge row inflating the card`);

  const wrapAt = html.indexOf('data-testid="matchmake-wrap"');
  const cardAt = html.indexOf('data-testid="matchmake-card"');
  const badgeAt = html.indexOf('data-testid="matchmake-badge"');
  const titleAt = html.indexOf('data-testid="matchmake-title"');
  const subtitleAt = html.indexOf('data-testid="matchmake-subtitle"');
  assert(wrapAt >= 0 && cardAt >= 0 && badgeAt >= 0 && titleAt >= 0 && subtitleAt >= 0, `${label} renders wrap, card, badge, title, and subtitle`);
  assert(cardAt < badgeAt && badgeAt < titleAt, `${label} badge is a child of the card, painted before MATCHMAKE`);
  assert(titleAt < subtitleAt, `${label} subtitle stays below MATCHMAKE`);

  const wrapStyle = flattenStyle(styleOf(html, "matchmake-wrap"));
  const pressableStyle = flattenStyle(styleOf(html, "matchmake-pressable"));
  const cardStyle = flattenStyle(styleOf(html, "matchmake-card"));
  const badgeStyle = flattenStyle(styleOf(html, "matchmake-badge"));
  const titleStyle = flattenStyle(styleOf(html, "matchmake-title"));
  const subtitleStyle = flattenStyle(styleOf(html, "matchmake-subtitle"));

  assertEqual(wrapStyle.overflow, "visible", `${label} wrap does not clip the perched pill`);
  assertEqual(pressableStyle.overflow, "visible", `${label} pressable does not clip the perched pill`);
  assertEqual(cardStyle.overflow, "visible", `${label} card does not clip the perched pill`);
  assertEqual(cardStyle.minHeight, 96, `${label} card keeps the compact original minHeight`);
  assertEqual(cardStyle.paddingVertical, 12, `${label} card keeps compact vertical padding`);
  assertEqual(cardStyle.justifyContent, "center", `${label} MATCHMAKE stays vertically centered`);
  assertEqual(cardStyle.alignItems, "center", `${label} MATCHMAKE stays horizontally centered`);

  assertEqual(badgeStyle.position, "absolute", `${label} badge is absolutely perched on the border`);
  assert(typeof badgeStyle.top === "number" && badgeStyle.top < 0, `${label} badge uses a negative top offset to straddle the top border`);
  assertEqual(
    badgeStyle.top,
    -((badgeStyle.height as number) / 2) - (cardStyle.borderWidth as number),
    `${label} badge vertical center sits on the outer top border`,
  );
  assert(typeof badgeStyle.top === "number" && badgeStyle.top <= -10, `${label} badge top offset is negative enough to straddle the border`);
  assertEqual(badgeStyle.right, 14, `${label} badge sits on the top-right edge`);
  assertEqual(badgeStyle.zIndex, 2, `${label} badge paints above the card border`);
  assertEqual(badgeStyle.height, 20, `${label} badge stays compact`);
  assertEqual(badgeStyle.backgroundColor, "#FFFFFF", `${label} badge fill is white`);
  assertEqual(badgeStyle.borderColor, "#000000", `${label} badge border is black`);
  assert(
    typeof badgeStyle.borderWidth === "number" && badgeStyle.borderWidth >= 1.5 && badgeStyle.borderWidth <= 2,
    `${label} badge border is 1.5–2pt`,
  );
  assertEqual(badgeStyle.borderRadius, 999, `${label} badge is a full pill`);

  const pillBottomInsideCard = (badgeStyle.height as number) + (badgeStyle.top as number);
  const titleTopInsideCard =
    (cardStyle.borderWidth as number) + (cardStyle.paddingVertical as number);
  assert(
    pillBottomInsideCard < titleTopInsideCard,
    `${label} perched pill stays above MATCHMAKE's padded content box`,
  );

  assertEqual(titleStyle.textAlign, "center", `${label} MATCHMAKE stays centered`);
  assertEqual(subtitleStyle.textAlign, "center", `${label} subtitle stays centered`);
  assert(typeof wrapStyle.marginTop === "number" && wrapStyle.marginTop >= 10, `${label} wrap leaves clearance above the protruding pill`);
}

async function loadButton() {
  return import("./MatchmakeButton");
}

void loadButton().then(
  ({
    MatchmakeButton,
    MATCHMAKE_BADGE_HEIGHT,
    MATCHMAKE_BADGE_STYLE,
    MATCHMAKE_CARD_STYLE,
    MATCHMAKE_WRAP_STYLE,
  }) => {
    assertEqual(MATCHMAKE_BADGE_HEIGHT, 20, "exported pill height is compact");
    assertEqual(MATCHMAKE_BADGE_STYLE.position, "absolute", "exported badge style is absolute");
    assertEqual(
      MATCHMAKE_BADGE_STYLE.top,
      -(MATCHMAKE_BADGE_HEIGHT / 2) - MATCHMAKE_CARD_STYLE.borderWidth,
      "exported badge straddles the outer top border",
    );
    assertEqual(MATCHMAKE_CARD_STYLE.minHeight, 96, "exported card keeps compact minHeight");
    assertEqual(MATCHMAKE_WRAP_STYLE.overflow, "visible", "exported wrap overflow is visible");
    assertEqual(MATCHMAKE_CARD_STYLE.overflow, "visible", "exported card overflow is visible");

    const online = renderToStaticMarkup(createElement(MatchmakeButton, { online: true, onPress() {} }));
    assertPerchedBadge(online, "online");
    assert(online.includes("PLAY WITH ANYONE ONLINE · 3–12 PLAYERS"), "online subtitle is the public match copy");

    const offline = renderToStaticMarkup(createElement(MatchmakeButton, { online: false, onPress() {} }));
    assertPerchedBadge(offline, "offline");
    assert(offline.includes("NO CONNECTION"), "offline subtitle is NO CONNECTION");
    assert(
      JSON.stringify(styleOf(online, "matchmake-badge")) === JSON.stringify(styleOf(offline, "matchmake-badge")),
      "offline state keeps the same edge-perched badge layout",
    );
    assert(
      JSON.stringify(flattenStyle(styleOf(online, "matchmake-card"))) ===
        JSON.stringify(flattenStyle(styleOf(offline, "matchmake-card"))),
      "offline state keeps the same compact card layout",
    );

    console.log("MatchmakeButton.host.test.ts passed");
  },
);
