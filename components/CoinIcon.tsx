import { View } from "react-native";

/**
 * Same coin mark as the Game Chart score chip: yellow body, black rim,
 * and a vertical slot. `sm` fits inline in a text-xs pill.
 */
export function CoinIcon({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  const compact = size === "sm";
  return (
    <View
      className={`${compact ? "w-3 h-4 rounded-[5px]" : "w-5 h-7 rounded-[8px]"} bg-yellow-200 border-2 border-black items-center justify-center ${className}`}
    >
      <View
        className={`${compact ? "w-0.5 h-2" : "w-1 h-3.5"} bg-black rounded-full`}
      />
    </View>
  );
}
