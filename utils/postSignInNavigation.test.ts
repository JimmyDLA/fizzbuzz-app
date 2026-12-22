import { LOGIN_ROUTE, SIGNUP_ROUTE } from "./singlePlayerAuth";
import { SINGLE_HOME_ROUTE, SINGLE_ROUTE } from "./modeSelect";
import {
  POST_SIGN_IN_HOME_ROUTE,
  createPostSignInRedirectGate,
  isPostSignInAuthPath,
  isSingleHomePath,
  normalizeAppPathname,
} from "./postSignInNavigation";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

assertEqual(POST_SIGN_IN_HOME_ROUTE, "/single/home", "post-sign-in home is Play Online");
assertEqual(normalizeAppPathname("/single/"), "/single", "trailing slash is stripped");
assertEqual(normalizeAppPathname("/single/home?rename=1"), "/single/home", "query is ignored");
assertEqual(normalizeAppPathname("  /single/login  "), "/single/login", "pathname is trimmed");
assertEqual(isSingleHomePath("/single/home"), true, "home path");
assertEqual(isSingleHomePath("/single/home?rename=1"), true, "home path with query");
assertEqual(isSingleHomePath("/single"), false, "sign-in is not home");
assertEqual(isPostSignInAuthPath(SINGLE_ROUTE), true, "sign-in is an auth path");
assertEqual(isPostSignInAuthPath("/single/index"), true, "index alias is an auth path");
assertEqual(isPostSignInAuthPath(LOGIN_ROUTE), true, "login is an auth path");
assertEqual(isPostSignInAuthPath(SIGNUP_ROUTE), true, "signup is an auth path");
assertEqual(isPostSignInAuthPath("/single/forgot-password"), false, "forgot password stays put");
assertEqual(isPostSignInAuthPath(SINGLE_HOME_ROUTE), false, "home is not an auth path");
assertEqual(isPostSignInAuthPath("/"), false, "mode select is not an auth path");

const google = createPostSignInRedirectGate();
assertEqual(
  google.nextRoute({ hasSession: false, pathname: SINGLE_ROUTE, focused: true }),
  null,
  "signed-out sign-in stays",
);
assertEqual(
  google.nextRoute({ hasSession: true, pathname: SINGLE_ROUTE, focused: true }),
  SINGLE_HOME_ROUTE,
  "google/apple session opens Play Online once",
);
assertEqual(
  google.nextRoute({ hasSession: true, pathname: SINGLE_ROUTE, focused: true }),
  null,
  "session effect cannot replace Play Online a second time",
);
assertEqual(
  google.nextRoute({ hasSession: true, pathname: SINGLE_HOME_ROUTE, focused: true }),
  null,
  "already on Play Online does not replace again",
);

const email = createPostSignInRedirectGate();
assertEqual(
  email.nextRoute({ hasSession: true, pathname: LOGIN_ROUTE, focused: false }),
  null,
  "unfocused sign-in under login does not redirect",
);
assertEqual(
  email.nextRoute({ hasSession: true, pathname: LOGIN_ROUTE, focused: true }),
  SINGLE_HOME_ROUTE,
  "email login opens Play Online once",
);
assertEqual(
  email.nextRoute({ hasSession: true, pathname: LOGIN_ROUTE, focused: true }),
  null,
  "login completion cannot stack a second Play Online",
);
assertEqual(
  email.nextRoute({ hasSession: true, pathname: SIGNUP_ROUTE, focused: true }),
  null,
  "signup uses the same one-shot gate",
);

const resignIn = createPostSignInRedirectGate();
assertEqual(
  resignIn.nextRoute({ hasSession: true, pathname: SINGLE_ROUTE, focused: true }),
  SINGLE_HOME_ROUTE,
  "first sign-in redirects",
);
assertEqual(
  resignIn.nextRoute({ hasSession: false, pathname: SINGLE_ROUTE, focused: true }),
  null,
  "sign-out clears the gate",
);
assertEqual(
  resignIn.nextRoute({ hasSession: true, pathname: SINGLE_ROUTE, focused: true }),
  SINGLE_HOME_ROUTE,
  "signing back in redirects again",
);

const alreadyHome = createPostSignInRedirectGate();
assertEqual(
  alreadyHome.nextRoute({ hasSession: true, pathname: "/single/home?rename=1", focused: true }),
  null,
  "rename query on home is not a second push",
);
assertEqual(
  alreadyHome.nextRoute({ hasSession: true, pathname: SINGLE_ROUTE, focused: true }),
  SINGLE_HOME_ROUTE,
  "leaving home without signing out can still redirect from sign-in",
);

const stackedCallers = createPostSignInRedirectGate();
const first = stackedCallers.nextRoute({
  hasSession: true,
  pathname: SINGLE_ROUTE,
  focused: true,
});
const second = stackedCallers.nextRoute({
  hasSession: true,
  pathname: SINGLE_ROUTE,
  focused: true,
});
assertEqual(first, SINGLE_HOME_ROUTE, "first post-sign-in caller navigates");
assertEqual(second, null, "second post-sign-in caller is dropped");
assertEqual(
  stackedCallers.nextRoute({ hasSession: true, pathname: SINGLE_HOME_ROUTE, focused: true }),
  null,
  "Play Online arrival clears the in-flight redirect",
);
assertEqual(
  stackedCallers.nextRoute({ hasSession: true, pathname: SINGLE_ROUTE, focused: true }),
  SINGLE_HOME_ROUTE,
  "a later signed-in visit to sign-in can redirect again",
);

console.log("postSignInNavigation.test.ts passed");
