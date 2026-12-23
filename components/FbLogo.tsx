import { Text, View } from "react-native";
import {
  DEV_BADGE_ANCHOR_STYLE,
  DEV_BADGE_FACE_STYLE,
  DEV_BADGE_LABEL,
  DEV_BADGE_LABEL_STYLE,
  DEV_BADGE_SHADOW_STYLE,
  FB_LOGO_DEV_BADGE_TEST_ID,
  FB_LOGO_TEST_ID,
  FB_LOGO_TILE_OVERFLOW,
  FB_LOGO_WRAP_STYLE,
  fbLogoDevBadgeModel,
} from "../utils/fbLogoDevBadge";
import type { AppEnvironment } from "../utils/appEnvironment";

type FbLogoProps = {
  tile: number;
  border: number;
  fb: number;
  marginBottom: number;
  borderColor: string;
  tileShadowClass: string;
  environment?: AppEnvironment;
};

export function FbLogo({
  tile,
  border,
  fb,
  marginBottom,
  borderColor,
  tileShadowClass,
  environment,
}: FbLogoProps) {
  const badge = fbLogoDevBadgeModel(environment);

  return (
    <View testID={`${FB_LOGO_TEST_ID}-wrap`} style={FB_LOGO_WRAP_STYLE}>
      <View
        testID={FB_LOGO_TEST_ID}
        style={{
          width: tile,
          height: tile,
          borderWidth: border,
          borderColor,
          borderRadius: 16,
          marginBottom,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ rotate: "-4deg" }],
          ...FB_LOGO_TILE_OVERFLOW,
        }}
        className={`bg-yellow-400 ${tileShadowClass}`}
      >
        <Text style={{ fontSize: fb, fontWeight: "900" }} className="text-black">
          FB
        </Text>
        {badge.show ? (
          <View
            testID={FB_LOGO_DEV_BADGE_TEST_ID}
            pointerEvents="none"
            style={DEV_BADGE_ANCHOR_STYLE}
          >
            <View style={DEV_BADGE_SHADOW_STYLE} />
            <View style={DEV_BADGE_FACE_STYLE}>
              <Text style={DEV_BADGE_LABEL_STYLE}>{DEV_BADGE_LABEL}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
