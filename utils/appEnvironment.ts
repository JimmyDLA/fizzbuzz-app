/**
 * Canonical app environment for UI that must differ between development and
 * production. `EXPO_PUBLIC_APP_ENV` wins when it is set; otherwise Metro and
 * development-client builds (`__DEV__`) count as development and release
 * builds count as production.
 */

export type AppEnvironment = "development" | "production";

export type AppEnvironmentInput = {
  appEnv?: string | null;
  isDev?: boolean;
};

export function isDevRuntime(): boolean {
  return typeof __DEV__ !== "undefined" && Boolean(__DEV__);
}

function normalizeAppEnv(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

/**
 * Resolve development vs production.
 * Explicit `development` / `dev` and `production` / `prod` / `preview` values
 * override the runtime flag. Unknown or blank values fall through to `__DEV__`.
 */
export function currentAppEnvironment(input: AppEnvironmentInput = {}): AppEnvironment {
  const raw = normalizeAppEnv(
    input.appEnv !== undefined ? input.appEnv : process.env.EXPO_PUBLIC_APP_ENV,
  );
  if (raw === "development" || raw === "dev") return "development";
  if (raw === "production" || raw === "prod" || raw === "preview") return "production";
  const isDev = input.isDev ?? isDevRuntime();
  return isDev ? "development" : "production";
}

export function shouldShowDevBadge(
  environment: AppEnvironment = currentAppEnvironment(),
): boolean {
  return environment === "development";
}
