import type { Food } from "../types";
import { macroKeys, macroLabel, macroSplit } from "../foodDisplay";

// A stacked bar showing how a food's calories split between protein, carbs and fat.
export function MacroBar({ food }: { food: Pick<Food, "kcal" | "protein" | "carbs" | "fat"> }) {
  const shares = macroSplit(food);
  if (!shares) return null; // nothing to split, so draw nothing
  return (
    <span className="macro-bar" role="img" aria-label={macroLabel(shares)}>
      {macroKeys
        .filter((key) => shares[key] >= 0.01)
        .map((key) => (
          <i className={key} style={{ flexGrow: shares[key] }} key={key} />
        ))}
    </span>
  );
}
