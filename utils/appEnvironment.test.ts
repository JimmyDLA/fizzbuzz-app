import {
  currentAppEnvironment,
  shouldShowDevBadge,
} from "./appEnvironment";
import { DEV_BADGE_LABEL, fbLogoDevBadgeModel } from "./fbLogoDevBadge";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

assertEqual(
  currentAppEnvironment({ appEnv: "development", isDev: false }),
  "development",
  "explicit development env wins over a release runtime",
);
assertEqual(
  currentAppEnvironment({ appEnv: "dev", isDev: false }),
  "development",
  "dev alias is development",
);
assertEqual(
  currentAppEnvironment({ appEnv: "production", isDev: true }),
  "production",
  "explicit production env wins over a dev runtime",
);
assertEqual(
  currentAppEnvironment({ appEnv: "prod", isDev: true }),
  "production",
  "prod alias is production",
);
assertEqual(
  currentAppEnvironment({ appEnv: "preview", isDev: true }),
  "production",
  "preview builds omit the development badge",
);
assertEqual(
  currentAppEnvironment({ appEnv: "", isDev: true }),
  "development",
  "blank env falls through to a development runtime",
);
assertEqual(
  currentAppEnvironment({ appEnv: "  ", isDev: false }),
  "production",
  "blank env falls through to a production runtime",
);
assertEqual(
  currentAppEnvironment({ appEnv: "staging", isDev: true }),
  "development",
  "unknown env falls through to the runtime flag",
);
assertEqual(
  currentAppEnvironment({ isDev: true }),
  "development",
  "dev runtime is development when env is unset",
);
assertEqual(
  currentAppEnvironment({ isDev: false }),
  "production",
  "release runtime is production when env is unset",
);

assertEqual(shouldShowDevBadge("development"), true, "development shows the Dev badge");
assertEqual(shouldShowDevBadge("production"), false, "production hides the Dev badge");

const developmentBadge = fbLogoDevBadgeModel("development");
assertEqual(developmentBadge.show, true, "development badge model is visible");
assertEqual(developmentBadge.label, DEV_BADGE_LABEL, "development badge label is Dev");
assertEqual(developmentBadge.wrapStyle.overflow, "visible", "logo wrap overflow stays visible");
assertEqual(developmentBadge.tileOverflow.overflow, "visible", "logo tile overflow stays visible");
assertEqual(developmentBadge.anchorStyle?.position, "absolute", "badge is perched absolutely");
assertEqual(developmentBadge.faceStyle?.borderColor, "#000000", "badge keeps a crisp black border");
assertEqual(developmentBadge.shadowStyle?.backgroundColor, "#000000", "badge keeps a hard shadow");

const productionBadge = fbLogoDevBadgeModel("production");
assertEqual(productionBadge.show, false, "production badge model is hidden");
assertEqual(productionBadge.label, null, "production omits the Dev label");
assertEqual(productionBadge.anchorStyle, null, "production omits badge layout");

const previousEnv = process.env.EXPO_PUBLIC_APP_ENV;
process.env.EXPO_PUBLIC_APP_ENV = "development";
assertEqual(currentAppEnvironment({ isDev: false }), "development", "process env development is read at call time");
process.env.EXPO_PUBLIC_APP_ENV = "production";
assertEqual(currentAppEnvironment({ isDev: true }), "production", "process env production is read at call time");
if (previousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
else process.env.EXPO_PUBLIC_APP_ENV = previousEnv;

console.log("utils/appEnvironment.test.ts passed");
