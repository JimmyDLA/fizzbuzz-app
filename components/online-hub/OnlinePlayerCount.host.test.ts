/**
 * Hub presence copy and the low-count prompt. Run via `npm test`.
 */
import { createElement, type ReactElement, type ReactNode } from "react";
import { onlinePresenceView, type OnlinePresenceSnapshot } from "../../utils/onlinePlayerCount";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

function node(tag: string, props: Props, children: ReactNode): ReactElement {
  const testID = props.testID;
  return createElement(
    tag,
    {
      "data-testid": typeof testID === "string" ? testID : undefined,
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
    return { impactAsync: async () => undefined, ImpactFeedbackStyle: { Light: "light" } };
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

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

function snapshot(onlinePlayers: number, waitingInLobby = 0): OnlinePresenceSnapshot {
  return {
    onlinePlayers,
    waitingInLobby,
    activeRooms: onlinePlayers > 0 ? 1 : 0,
    cachedAt: "2026-12-20T03:45:50.099Z",
  };
}

async function loadUi() {
  const count = await import("./OnlinePlayerCount");
  const prompt = await import("./LowCountPrompt");
  return { OnlinePlayerCount: count.OnlinePlayerCount, LowCountPrompt: prompt.LowCountPrompt };
}

void loadUi().then(({ OnlinePlayerCount, LowCountPrompt }) => {
  const zero = renderToStaticMarkup(
    createElement(OnlinePlayerCount, { view: onlinePresenceView({ status: "ready", snapshot: snapshot(0) }) }),
  );
  assert(zero.includes("0 players online"), "renders 0 players online");

  const one = renderToStaticMarkup(
    createElement(OnlinePlayerCount, { view: onlinePresenceView({ status: "ready", snapshot: snapshot(1) }) }),
  );
  assert(one.includes("1 player online"), "renders 1 player online");

  const twelve = renderToStaticMarkup(
    createElement(OnlinePlayerCount, {
      view: onlinePresenceView({ status: "ready", snapshot: snapshot(12, 2) }),
    }),
  );
  assert(twelve.includes("12 players online"), "renders 12 players online");
  assert(twelve.includes("2 waiting in lobby"), "renders waiting in lobby when present");

  const loading = renderToStaticMarkup(
    createElement(OnlinePlayerCount, { view: onlinePresenceView({ status: "loading", snapshot: null }) }),
  );
  assert(loading.includes("Checking who"), "renders a subtle loading label");

  const failed = renderToStaticMarkup(
    createElement(OnlinePlayerCount, { view: onlinePresenceView({ status: "error", snapshot: null }) }),
  );
  assert(!failed.includes("players online"), "failed first fetch does not invent a count");

  const lowPrompt = renderToStaticMarkup(
    createElement(LowCountPrompt, {
      visible: onlinePresenceView({ status: "ready", snapshot: snapshot(2) }).showLowCountPrompt,
      onPartyMode() {},
      onPractice() {},
    }),
  );
  assert(lowPrompt.includes("low-count-prompt"), "shows the prompt when onlinePlayers is 2");
  assert(lowPrompt.includes("PARTY MODE"), "prompt has a Party Mode action");
  assert(lowPrompt.includes("PRACTICE"), "prompt has a Practice action");

  const highPrompt = renderToStaticMarkup(
    createElement(LowCountPrompt, {
      visible: onlinePresenceView({ status: "ready", snapshot: snapshot(3) }).showLowCountPrompt,
      onPartyMode() {},
      onPractice() {},
    }),
  );
  assert(!highPrompt.includes("low-count-prompt"), "hides the prompt when onlinePlayers is 3");

  const loadingPrompt = renderToStaticMarkup(
    createElement(LowCountPrompt, {
      visible: onlinePresenceView({ status: "loading", snapshot: null }).showLowCountPrompt,
      onPartyMode() {},
      onPractice() {},
    }),
  );
  assert(!loadingPrompt.includes("low-count-prompt"), "hides the prompt while loading");

  const errorPrompt = renderToStaticMarkup(
    createElement(LowCountPrompt, {
      visible: onlinePresenceView({ status: "error", snapshot: null }).showLowCountPrompt,
      onPartyMode() {},
      onPractice() {},
    }),
  );
  assert(!errorPrompt.includes("low-count-prompt"), "hides the prompt after a failed fetch");

  console.log("OnlinePlayerCount.host.test.ts passed");
});
