/**
 * The HOST pill must render inside the host's own row, with the same anchor
 * when the ready dot is showing and when a sit-out hides it.
 */
import { createElement, type ReactElement, type ReactNode } from "react";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

function node(
  tag: string,
  props: Props,
  children: ReactNode,
): ReactElement {
  const testID = props.testID;
  const style = props.style;
  const className = props.className;
  return createElement(
    tag,
    {
      "data-testid": typeof testID === "string" ? testID : undefined,
      "data-style": style == null ? "" : JSON.stringify(style),
      "data-class": typeof className === "string" ? className : "",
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
  Text,
  View,
};

const nodeModule: { prototype: { require: (this: unknown, id: string) => any } } =
  require("module");
const originalRequire = nodeModule.prototype.require;
nodeModule.prototype.require = function patchedRequire(this: unknown, id: string) {
  if (id === "react-native") return reactNative;
  if (id === "lottie-react-native") return { __esModule: true, default: () => null };
  if (id === "react-redux") {
    return {
      useSelector: (select: (state: { lobby: { theme: string } }) => unknown) =>
        select({ lobby: { theme: "light" } }),
    };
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

type CardProps = {
  name: string;
  isMe: boolean;
  isHost: boolean;
  rank: number;
  score: number;
  isReady?: boolean;
  isConnected: boolean;
};

type RetroPlayerCardComponent = (props: CardProps) => ReactElement;

async function loadCard(): Promise<{
  RetroPlayerCard: RetroPlayerCardComponent;
  HOST_BADGE_STYLE: {
    position: string;
    top: number;
    right: number;
    transform: { translateY: string }[];
  };
}> {
  return import("./RetroPlayerCard");
}

function markup(card: RetroPlayerCardComponent, props: CardProps): string {
  return renderToStaticMarkup(createElement(card, props));
}

function badgeStyle(html: string, name: string): {
  position?: string;
  top?: number;
  right?: number;
  transform?: { translateY?: string }[];
} {
  const marker = `data-testid="host-badge-${name}"`;
  const at = html.indexOf(marker);
  assert(at >= 0, `${name} renders a HOST badge`);
  const tagStart = html.lastIndexOf("<div", at);
  const tagEnd = html.indexOf(">", at);
  const tag = html.slice(tagStart, tagEnd);
  const match = tag.match(/data-style="([^"]*)"/);
  assert(match != null, `${name} badge carries its style`);
  const raw = match[1].replaceAll("&quot;", '"');
  return JSON.parse(raw) as {
    position?: string;
    top?: number;
    right?: number;
    transform?: { translateY?: string }[];
  };
}

/** End offset of the div whose opening tag contains `openAt`. */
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

function rowOwnsBadge(html: string, name: string): boolean {
  const rowAt = html.indexOf(`data-testid="player-row-${name}"`);
  const badgeAt = html.indexOf(`data-testid="host-badge-${name}"`);
  const nameAt = html.indexOf(`data-testid="player-name-${name}"`);
  if (rowAt < 0 || badgeAt < 0 || nameAt < 0) return false;
  const rowClose = elementClosesAt(html, rowAt);
  const nameClose = elementClosesAt(html, nameAt);
  // Inside this row, and not inside the name column that changes width.
  return rowAt < badgeAt && badgeAt < rowClose && nameClose < badgeAt;
}

async function main(): Promise<void> {
  const { RetroPlayerCard, HOST_BADGE_STYLE } = await loadCard();

  assertEqual(HOST_BADGE_STYLE.position, "absolute", "badge is absolutely positioned");
  assertEqual(HOST_BADGE_STYLE.top, 0, "badge top is the row's top edge");
  assert(HOST_BADGE_STYLE.right >= 0, "badge stays inside the row's right edge");
  assertEqual(
    HOST_BADGE_STYLE.transform[0]?.translateY,
    "-50%",
    "half the pill sits above the row's top border",
  );

  const seats: CardProps[] = [
    {
      name: "Max",
      isMe: false,
      isHost: false,
      rank: 1,
      score: 9,
      isConnected: true,
    },
    {
      name: "Jim",
      isMe: true,
      isHost: true,
      rank: 2,
      score: 6,
      isConnected: true,
    },
    {
      name: "Eva",
      isMe: false,
      isHost: false,
      rank: 3,
      score: 3,
      isConnected: true,
    },
  ];

  function chart(sittingOut: boolean): string {
    return seats
      .map((seat) =>
        markup(RetroPlayerCard, {
          ...seat,
          isReady: sittingOut ? undefined : false,
        }),
      )
      .join("");
  }

  const playing = chart(false);
  const sittingOut = chart(true);

  assert(playing.includes(">HOST<"), "ready chart shows HOST");
  assert(sittingOut.includes(">HOST<"), "sit-out chart shows HOST");
  assert(!playing.includes("host-badge-Max"), "rank 1 is not the host");
  assert(!playing.includes("host-badge-Eva"), "rank 3 is not the host");
  assert(rowOwnsBadge(playing, "Jim"), "HOST renders inside Jim's row while playing");
  assert(rowOwnsBadge(sittingOut, "Jim"), "HOST renders inside Jim's row while sitting out");
  assert(
    !sittingOut.slice(0, sittingOut.indexOf("host-badge-Jim")).includes("host-badge-"),
    "sit-out does not paint HOST on the #1 row",
  );

  const playingStyle = badgeStyle(playing, "Jim");
  const sittingStyle = badgeStyle(sittingOut, "Jim");
  assertEqual(
    JSON.stringify(playingStyle),
    JSON.stringify(sittingStyle),
    "sit-out does not change the HOST anchor",
  );
  assertEqual(
    JSON.stringify(playingStyle),
    JSON.stringify(HOST_BADGE_STYLE),
    "rendered anchor is the row anchor",
  );
  assert(playingStyle.right != null && playingStyle.right >= 0, "playing badge is inside the row");
  assert(
    sittingStyle.right != null && sittingStyle.right >= 0,
    "sit-out badge is inside the row",
  );

  const hostFirst = markup(RetroPlayerCard, {
    name: "Max",
    isMe: true,
    isHost: true,
    rank: 1,
    score: 9,
    isConnected: true,
  });
  const hostLast = markup(RetroPlayerCard, {
    name: "Eva",
    isMe: false,
    isHost: true,
    rank: 3,
    score: 3,
    isReady: false,
    isConnected: true,
  });
  assert(rowOwnsBadge(hostFirst, "Max"), "HOST stays on the #1 host row");
  assert(rowOwnsBadge(hostLast, "Eva"), "HOST stays on the last host row");
  assertEqual(
    JSON.stringify(badgeStyle(hostFirst, "Max")),
    JSON.stringify(badgeStyle(hostLast, "Eva")),
    "rank does not change the HOST anchor",
  );

  console.log("host badge placement: ok");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
