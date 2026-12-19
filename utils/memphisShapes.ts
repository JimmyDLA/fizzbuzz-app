/** Top-left yellow circle sits lower once a Back button occupies that corner. */
export const BACK_BUTTON_DEBRIS_TOP = "13%";

export type MemphisShape = {
  type: string;
  color: string;
  size?: number;
  top: string;
  left: string;
  rotate?: string;
};

export const memphisShapes: MemphisShape[] = [
  {
    type: "circle",
    color: "bg-yellow-400",
    size: 24,
    top: "10%",
    left: "8%",
  },
  { type: "circle", color: "bg-pink-400", size: 16, top: "75%", left: "82%" },
  {
    type: "square",
    color: "bg-cyan-400",
    size: 20,
    top: "22%",
    left: "84%",
    rotate: "45deg",
  },
  {
    type: "square",
    color: "bg-yellow-400",
    size: 18,
    top: "85%",
    left: "12%",
    rotate: "15deg",
  },
  {
    type: "triangle",
    color: "bg-pink-500",
    size: 24,
    top: "45%",
    left: "10%",
  },
  { type: "dots", color: "text-black", top: "12%", left: "68%" },
  { type: "dots", color: "text-black", top: "68%", left: "8%" },
];

/** Screens with a top-left Back button nudge the yellow circle out from under it. */
export function memphisShapesForChrome(hasBackButton: boolean): MemphisShape[] {
  if (!hasBackButton) return memphisShapes;
  return memphisShapes.map((shape) =>
    shape.type === "circle" && shape.top === "10%" && shape.left === "8%"
      ? { ...shape, top: BACK_BUTTON_DEBRIS_TOP }
      : shape,
  );
}
