/**
 * Post-sign-in redirect onto Play Online (`/single/home`).
 *
 * Google, Apple, and email sign-in all update the auth session and then used to
 * navigate from both the completion handler and the sign-in screen's session
 * effect. `/single` also stays mounted under `/single/login` and `/single/signup`,
 * so email success fired that effect a second time. Two `replace` calls made
 * Play Online slide in twice.
 *
 * One gate owns the redirect: the first focused caller to see a signed-in player
 * on an auth screen gets `/single/home`. Later callers get nothing until Play
 * Online is showing or the player signs out, which clears the gate.
 */

import { SINGLE_HOME_ROUTE, SINGLE_ROUTE } from "./modeSelect";
import { LOGIN_ROUTE, SIGNUP_ROUTE } from "./singlePlayerAuth";

export const POST_SIGN_IN_HOME_ROUTE = SINGLE_HOME_ROUTE;

const AUTH_PATHS = new Set<string>([SINGLE_ROUTE, `${SINGLE_ROUTE}/index`, LOGIN_ROUTE, SIGNUP_ROUTE]);

export function normalizeAppPathname(pathname: string | null | undefined): string {
  if (!pathname) return "";
  const trimmed = pathname.trim();
  if (!trimmed) return "";
  const withoutQuery = trimmed.split("?")[0]?.split("#")[0] ?? "";
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

export function isSingleHomePath(pathname: string | null | undefined): boolean {
  const path = normalizeAppPathname(pathname);
  return path === SINGLE_HOME_ROUTE || path.startsWith(`${SINGLE_HOME_ROUTE}/`);
}

export function isPostSignInAuthPath(pathname: string | null | undefined): boolean {
  return AUTH_PATHS.has(normalizeAppPathname(pathname));
}

export type PostSignInRedirectInput = {
  hasSession: boolean;
  pathname: string | null | undefined;
  focused?: boolean;
};

export type PostSignInRedirectGate = {
  nextRoute(input: PostSignInRedirectInput): typeof POST_SIGN_IN_HOME_ROUTE | null;
  reset(): void;
};

export function createPostSignInRedirectGate(): PostSignInRedirectGate {
  let consumed = false;

  return {
    reset() {
      consumed = false;
    },
    nextRoute(input) {
      if (!input.hasSession) {
        consumed = false;
        return null;
      }
      if (isSingleHomePath(input.pathname)) {
        consumed = false;
        return null;
      }
      if (input.focused === false) return null;
      if (!isPostSignInAuthPath(input.pathname)) return null;
      if (consumed) return null;
      consumed = true;
      return POST_SIGN_IN_HOME_ROUTE;
    },
  };
}

/** Shared by the sign-in, login, and signup screens so they cannot each replace. */
export const postSignInRedirectGate = createPostSignInRedirectGate();
