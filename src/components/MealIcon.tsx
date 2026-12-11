import type { Slot } from "../types";

// The icon of a meal slot. Without a slot it is the generic meal icon (saved meals, planner meals).
export function MealIcon({ size = 40, slot }: { size?: number; slot?: Slot }) {
  const name = slot ?? "meal";
  return (
    <img
      src={`/assets/categories/${name}.png`}
      alt={slot ? "" : "Meal"}
      width={size}
      height={size}
      draggable={false}
    />
  );
}
