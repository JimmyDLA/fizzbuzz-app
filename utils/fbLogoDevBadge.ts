/**
 * Layout for the "Dev" pill perched on the FB logo tile.
 * Absolute positioning keeps the logo and surrounding screen from shifting.
 */

import {
  currentAppEnvironment,
  shouldShowDevBadge,
  type AppEnvironment,
} from "./appEnvironment";

export const DEV_BADGE_LABEL = "Dev";
export const DEV_BADGE_HEIGHT = 22;
export const DEV_BADGE_BORDER_WIDTH = 2;
export const DEV_BADGE_SHADOW_OFFSET = 2;
export const FB_LOGO_TEST_ID = "fb-logo";
export const FB_LOGO_DEV_BADGE_TEST_ID = "fb-logo-dev-badge";

export const FB_LOGO_WRAP_STYLE = {
  overflow: "visible" as const,
  position: "relative" as const,
};

export const FB_LOGO_TILE_OVERFLOW = {
  overflow: "visible" as const,
  position: "relative" as const,
};

export const DEV_BADGE_ANCHOR_STYLE = {
  position: "absolute" as const,
  top: -10,
  right: -14,
  zIndex: 2,
  overflow: "visible" as const,
};

export const DEV_BADGE_SHADOW_STYLE = {
  position: "absolute" as const,
  top: DEV_BADGE_SHADOW_OFFSET,
  left: DEV_BADGE_SHADOW_OFFSET,
  right: -DEV_BADGE_SHADOW_OFFSET,
  bottom: -DEV_BADGE_SHADOW_OFFSET,
  borderRadius: 999,
  backgroundColor: "#000000",
};

export const DEV_BADGE_FACE_STYLE = {
  height: DEV_BADGE_HEIGHT,
  paddingHorizontal: 8,
  borderWidth: DEV_BADGE_BORDER_WIDTH,
  borderColor: "#000000",
  borderRadius: 999,
  backgroundColor: "#FFFFFF",
  alignItems: "center" as const,
  justifyContent: "center" as const,
  overflow: "visible" as const,
};

export const DEV_BADGE_LABEL_STYLE = {
  fontSize: 11,
  fontWeight: "900" as const,
  letterSpacing: 0.6,
  color: "#000000",
  textAlign: "center" as const,
};

export type FbLogoDevBadgeModel = {
  environment: AppEnvironment;
  show: boolean;
  label: typeof DEV_BADGE_LABEL | null;
  wrapStyle: typeof FB_LOGO_WRAP_STYLE;
  tileOverflow: typeof FB_LOGO_TILE_OVERFLOW;
  anchorStyle: typeof DEV_BADGE_ANCHOR_STYLE | null;
  shadowStyle: typeof DEV_BADGE_SHADOW_STYLE | null;
  faceStyle: typeof DEV_BADGE_FACE_STYLE | null;
  labelStyle: typeof DEV_BADGE_LABEL_STYLE | null;
};

export function fbLogoDevBadgeModel(
  environment: AppEnvironment = currentAppEnvironment(),
): FbLogoDevBadgeModel {
  const show = shouldShowDevBadge(environment);
  return {
    environment,
    show,
    label: show ? DEV_BADGE_LABEL : null,
    wrapStyle: FB_LOGO_WRAP_STYLE,
    tileOverflow: FB_LOGO_TILE_OVERFLOW,
    anchorStyle: show ? DEV_BADGE_ANCHOR_STYLE : null,
    shadowStyle: show ? DEV_BADGE_SHADOW_STYLE : null,
    faceStyle: show ? DEV_BADGE_FACE_STYLE : null,
    labelStyle: show ? DEV_BADGE_LABEL_STYLE : null,
  };
}
