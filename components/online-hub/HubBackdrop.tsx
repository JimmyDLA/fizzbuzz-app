import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { memphisShapesForChrome } from "../../utils/memphisShapes";
import { HUB_CREAM } from "./chrome";

/** Cream comic-pop canvas with the same debris shapes as Mode Select. */
export function HubBackdrop({ children }: { children: ReactNode }) {
  const shapes = memphisShapesForChrome(true);
  return (
    <View style={[StyleSheet.absoluteFillObject, { backgroundColor: HUB_CREAM }]}>
      {shapes.map((shape, index) => {
        const transform = shape.rotate ? [{ rotate: shape.rotate }] : [];
        if (shape.type === "dots") {
          return (
            <View
              key={index}
              style={{ position: "absolute", top: shape.top as never, left: shape.left as never, opacity: 0.15 }}
            >
              <Text className="font-black tracking-widest text-lg text-black">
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
              borderColor: "#000000",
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
