/**
 * Log In omits the "Need an account? Sign up" footer. Sign Up still shows
 * "Already have an account? Log in". Forgot password stays on Log In.
 */
import { createElement, type ReactElement, type ReactNode } from "react";

declare function require(id: string): any;

const { renderToStaticMarkup } = require("react-dom/server") as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

type Props = Record<string, unknown>;

function node(tag: string, props: Props, children: ReactNode): ReactElement {
  const style = props.style;
  return createElement(
    tag,
    {
      "data-style": style == null ? "" : JSON.stringify(style),
      "data-title": typeof props.title === "string" ? props.title : undefined,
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

const reactNative = {
  Text,
  View,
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
  if (id.includes("usePostSignInRedirect")) {
    return { usePostSignInRedirect: () => undefined };
  }
  if (id.includes("authSession")) {
    return { authSession: { hydrate: async () => undefined } };
  }
  if (id.includes("supabaseAuth")) {
    return {
      signInWithEmail: async () => ({ token: "t", user: { id: "1" } }),
      signUpWithEmail: async () => ({ kind: "session", token: "t", user: { id: "1" } }),
    };
  }
  if (id.includes("InlineErrorBanner")) return { InlineErrorBanner: stub("InlineErrorBanner") };
  if (id.includes("RetroField")) {
    return {
      RetroField: function RetroField(props: Props) {
        return node("label", props, props.label as ReactNode);
      },
    };
  }
  if (id.includes("RetroButton")) {
    return {
      RetroButton: function RetroButton(props: Props) {
        return node("button", props, props.title as ReactNode);
      },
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

async function main(): Promise<void> {
  const { AuthForm } = await import("./AuthForm");

  const loginHtml = renderToStaticMarkup(createElement(AuthForm, { mode: "login" }));
  assert(loginHtml.includes("Forgot password?"), "login still shows forgot password");
  assert(loginHtml.includes("LOG IN"), "login still shows the LOG IN button");
  assert(!loginHtml.includes("Need an account?"), "login does not render Need an account?");
  assert(!loginHtml.includes("Sign up"), "login does not render the Sign up footer link");
  assert(!loginHtml.includes("Already have an account?"), "login does not show the signup footer");

  const loginButtonAt = loginHtml.indexOf('data-title="LOG IN"');
  assert(loginButtonAt >= 0, "login renders the LOG IN button");
  const loginButtonStart = loginHtml.lastIndexOf("<button", loginButtonAt);
  const loginButton = loginHtml.slice(loginButtonStart, loginHtml.indexOf(">", loginButtonAt));
  const loginStyleMatch = loginButton.match(/data-style="([^"]*)"/);
  assert(loginStyleMatch != null, "login button records its style");
  const loginStyle = JSON.parse(loginStyleMatch[1].replaceAll("&quot;", '"')) as {
    marginBottom?: number;
  };
  assertEqual(loginStyle.marginBottom, 0, "login button drops leftover footer spacing");
  const afterLoginButton = loginHtml.slice(loginHtml.indexOf("</button>", loginButtonAt) + "</button>".length);
  assert(
    afterLoginButton.replace(/<\/?[^>]+>/g, "").trim() === "",
    "login card ends after the LOG IN button",
  );

  const signupHtml = renderToStaticMarkup(createElement(AuthForm, { mode: "signup" }));
  assert(signupHtml.includes("Already have an account?"), "signup keeps the account footer lead");
  assert(signupHtml.includes("Log in"), "signup keeps the Log in footer link");
  assert(!signupHtml.includes("Need an account?"), "signup does not show the login footer");
  assert(!signupHtml.includes("Forgot password?"), "signup still has no forgot password link");
  assert(signupHtml.includes("CREATE ACCOUNT"), "signup still shows the CREATE ACCOUNT button");

  const signupButtonAt = signupHtml.indexOf('data-title="CREATE ACCOUNT"');
  assert(signupButtonAt >= 0, "signup renders the CREATE ACCOUNT button");
  const signupButtonStart = signupHtml.lastIndexOf("<button", signupButtonAt);
  const signupButtonEnd = signupHtml.indexOf(">", signupButtonAt);
  const signupButton = signupHtml.slice(signupButtonStart, signupButtonEnd);
  assert(
    !signupButton.includes("marginBottom"),
    "signup button keeps its default spacing above the footer",
  );

  console.log("AuthForm.host.test.ts passed");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
