/**
 * Multiplayer and single-player screens render the FB logo, with a perched
 * "Dev" badge in development and no badge in production.
 */
import { createElement, type ReactElement, type ReactNode } from "react";
import {
  DEV_BADGE_LABEL,
  FB_LOGO_DEV_BADGE_TEST_ID,
  FB_LOGO_TEST_ID,
} from "./fbLogoDevBadge";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

function flattenStyle(style: unknown): Record<string, unknown> {
  if (style == null) return {};
  if (Array.isArray(style)) {
    return style.reduce<Record<string, unknown>>((acc, part) => ({ ...acc, ...flattenStyle(part) }), {});
  }
  if (typeof style === "object") return { ...(style as Record<string, unknown>) };
  return {};
}

function node(tag: string, props: Props, children: ReactNode): ReactElement {
  const testID = props.testID;
  const style = props.style;
  const className = props.className;
  return createElement(
    tag,
    {
      "data-testid": typeof testID === "string" ? testID : undefined,
      "data-style": style == null ? "" : JSON.stringify(flattenStyle(style)),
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

function passthrough(tag: string) {
  return function Passthrough(props: Props) {
    return node(tag, props, props.children as ReactNode);
  };
}

function stub(name: string) {
  return function Stub(props: Props) {
    return node("div", { ...props, testID: name }, (props.children ?? props.title) as ReactNode);
  };
}

const lobbyState = {
  lobby: {
    theme: "light",
    gameMode: "party",
    playerName: "",
  },
};

const reactNative = {
  Text,
  View,
  TextInput: passthrough("input"),
  ScrollView: passthrough("div"),
  KeyboardAvoidingView: passthrough("div"),
  TouchableWithoutFeedback: passthrough("div"),
  TouchableOpacity: passthrough("button"),
  Pressable: passthrough("button"),
  ActivityIndicator: passthrough("div"),
  Keyboard: { dismiss() {} },
  Platform: { OS: "ios" },
  StyleSheet: {
    absoluteFillObject: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
    create: (styles: unknown) => styles,
  },
  BackHandler: {
    addEventListener: () => ({ remove() {} }),
  },
};

const nodeModule: { prototype: { require: (this: unknown, id: string) => any } } = require("module");
const originalRequire = nodeModule.prototype.require;
nodeModule.prototype.require = function patchedRequire(this: unknown, id: string) {
  if (id === "react-native") return reactNative;
  if (id === "react-redux") {
    return {
      useSelector: (selector: (state: typeof lobbyState) => unknown) => selector(lobbyState),
      useDispatch: () => () => undefined,
    };
  }
  if (id === "expo-router") {
    return {
      useRouter: () => ({
        push() {},
        replace() {},
        back() {},
        canGoBack: () => false,
        setParams() {},
      }),
      usePathname: () => "/single",
      useIsFocused: () => true,
    };
  }
  if (id === "expo-apple-authentication") {
    return {
      signInAsync: async () => ({}),
      AppleAuthenticationScope: { FULL_NAME: "FULL_NAME", EMAIL: "EMAIL" },
    };
  }
  if (id === "expo-web-browser") {
    return { maybeCompleteAuthSession() {} };
  }
  if (id.includes("SettingsDropdown")) return { SettingsDropdown: stub("SettingsDropdown") };
  if (id.includes("RetroIconButton")) return { RetroIconButton: stub("RetroIconButton") };
  if (id.includes("RetroButton")) return { RetroButton: stub("RetroButton") };
  if (id.includes("RetroInput")) return { RetroInput: stub("RetroInput") };
  if (id.includes("AuthProviderButton")) {
    return {
      GoogleSignInButton: stub("GoogleSignInButton"),
      AppleSignInButton: stub("AppleSignInButton"),
    };
  }
  if (id.includes("GoogleAuthRequest")) return { GoogleAuthRequest: stub("GoogleAuthRequest") };
  if (id.includes("InlineErrorBanner")) return { InlineErrorBanner: stub("InlineErrorBanner") };
  if (id.includes("colyseusService")) {
    return { colyseusService: { connectAsHost: async () => "0000", connectAsJoin: async () => "0000" } };
  }
  if (id.includes("authSession")) {
    return {
      authSession: {
        hydrate: async () => null,
        subscribe: () => () => undefined,
        getSnapshot: () => null,
      },
    };
  }
  if (id.includes("supabaseAuth")) {
    return {
      signInWithAppleIdToken: async () => undefined,
      signInWithGoogleIdToken: async () => undefined,
      createAppleNoncePair: async () => ({ rawNonce: "n", hashedNonce: "h" }),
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

function assertLogoBadge(html: string, environment: "development" | "production", label: string): void {
  assert(html.includes(">FB<") || html.includes("FB"), `${label} renders the FB logo`);
  assert(html.includes(`data-testid="${FB_LOGO_TEST_ID}"`), `${label} renders the FB logo tile`);

  const wrapStyle = styleOf(html, `${FB_LOGO_TEST_ID}-wrap`);
  const tileStyle = styleOf(html, FB_LOGO_TEST_ID);
  assertEqual(wrapStyle.overflow, "visible", `${label} logo wrap does not clip the badge`);
  assertEqual(tileStyle.overflow, "visible", `${label} logo tile does not clip the badge`);
  assertEqual(tileStyle.width, tileStyle.height, `${label} FB logo stays square`);

  if (environment === "development") {
    assert(html.includes(DEV_BADGE_LABEL), `${label} shows the Dev badge in development`);
    assert(
      html.includes(`data-testid="${FB_LOGO_DEV_BADGE_TEST_ID}"`),
      `${label} perches the Dev badge on the FB logo`,
    );
    const logoAt = html.indexOf(`data-testid="${FB_LOGO_TEST_ID}"`);
    const badgeAt = html.indexOf(`data-testid="${FB_LOGO_DEV_BADGE_TEST_ID}"`);
    assert(logoAt >= 0 && badgeAt > logoAt, `${label} badge is a child of the FB logo tile`);
    const badgeStyle = styleOf(html, FB_LOGO_DEV_BADGE_TEST_ID);
    assertEqual(badgeStyle.position, "absolute", `${label} badge is absolutely perched`);
    assert(typeof badgeStyle.top === "number" && badgeStyle.top < 0, `${label} badge sits on the logo edge`);
    assertEqual(badgeStyle.overflow, "visible", `${label} badge overflow stays visible`);
  } else {
    assert(!html.includes(`data-testid="${FB_LOGO_DEV_BADGE_TEST_ID}"`), `${label} omits the Dev badge in production`);
    assert(!html.includes(`>${DEV_BADGE_LABEL}<`), `${label} omits the Dev label in production`);
  }
}

async function main(): Promise<void> {
  const previousEnv = process.env.EXPO_PUBLIC_APP_ENV;
  const { default: MultiplayerScreen } = await import("../app/multiplayer");
  const { default: SingleSignInScreen } = await import("../app/single/index");
  const { FbLogo } = await import("../components/FbLogo");

  process.env.EXPO_PUBLIC_APP_ENV = "development";
  const multiplayerDev = renderToStaticMarkup(createElement(MultiplayerScreen));
  assertLogoBadge(multiplayerDev, "development", "multiplayer");
  assert(multiplayerDev.includes("HOST GAME") || multiplayerDev.includes("MULTIPLAYER"), "multiplayer still renders its home actions");

  const singleDev = renderToStaticMarkup(createElement(SingleSignInScreen));
  assertLogoBadge(singleDev, "development", "single-player");
  assert(singleDev.includes("SAVE YOUR PROGRESS"), "single-player still renders the sign-in card");

  const logoDev = renderToStaticMarkup(
    createElement(FbLogo, {
      tile: 144,
      border: 4,
      fb: 60,
      marginBottom: 24,
      borderColor: "#000000",
      tileShadowClass: "shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]",
      environment: "development",
    }),
  );
  assertLogoBadge(logoDev, "development", "shared FB logo");
  const devTile = styleOf(logoDev, FB_LOGO_TEST_ID);

  process.env.EXPO_PUBLIC_APP_ENV = "production";
  const multiplayerProd = renderToStaticMarkup(createElement(MultiplayerScreen));
  assertLogoBadge(multiplayerProd, "production", "multiplayer");

  const singleProd = renderToStaticMarkup(createElement(SingleSignInScreen));
  assertLogoBadge(singleProd, "production", "single-player");

  const logoProd = renderToStaticMarkup(
    createElement(FbLogo, {
      tile: 144,
      border: 4,
      fb: 60,
      marginBottom: 24,
      borderColor: "#000000",
      tileShadowClass: "shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]",
      environment: "production",
    }),
  );
  assertLogoBadge(logoProd, "production", "shared FB logo");
  const prodTile = styleOf(logoProd, FB_LOGO_TEST_ID);
  assertEqual(prodTile.width, devTile.width, "production keeps the same FB logo width");
  assertEqual(prodTile.height, devTile.height, "production keeps the same FB logo height");
  assertEqual(prodTile.marginBottom, devTile.marginBottom, "production keeps the same FB logo spacing");

  if (previousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
  else process.env.EXPO_PUBLIC_APP_ENV = previousEnv;

  console.log("utils/fbLogoDevBadge.test.ts passed");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
