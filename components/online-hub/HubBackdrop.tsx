import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useHubTheme } from "../../hooks/useHubTheme";
import { memphisShapesForChrome } from "../../utils/memphisShapes";

/** Comic-pop canvas with the same debris shapes and chromeTokens as Mode Select. */
export function HubBackdrop({ children }: { children: ReactNode }) {
  const hub = useHubTheme();
  const shapes = memphisShapesForChrome(true);
  return (
    <View style={StyleSheet.absoluteFillObject} className={hub.chrome.backgroundClass}>
      {shapes.map((shape, index) => {
        const transform = shape.rotate ? [{ rotate: shape.rotate }] : [];
        if (shape.type === "dots") {
          return (
            <View
              key={index}
              style={{ position: "absolute", top: shape.top as never, left: shape.left as never, opacity: 0.15 }}
            >
              <Text className={`font-black tracking-widest text-lg ${hub.dotsClass}`}>
                •••••{"\n"}•••••{"\n"}•••••
              </Text>
            </View>
          );
        }
        return (
          <View
            key={index}
            style={{
              position: "absolute",
              top: shape.top as never,
              left: shape.left as never,
              width: shape.size,
              height: shape.size,
              borderRadius: shape.type === "circle" ? 999 : 4,
              borderWidth: 2,
              borderColor: hub.border,
              transform: transform as never,
              opacity: 0.4,
            }}
            className={shape.color}
          />
        );
      })}
      {children}
    </View>
  );
}
