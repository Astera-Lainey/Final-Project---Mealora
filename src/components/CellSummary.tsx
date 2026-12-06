import type { ButtonHTMLAttributes } from "react";
import type { PlannedItem } from "../types";
import { displayName } from "../foodDisplay";
import { findFood, format, totals } from "../nutrition";
import { FoodImage } from "./FoodImage";
import { MacroBar } from "./MacroBar";

const PREVIEW = 3; // rows shown while collapsed

// A compact view of a crowded planner cell: its total, one macro bar and a short list of foods.
export function CellSummary({
  items,
  expanded,
  onToggleExpanded,
  itemProps,
}: {
  items: PlannedItem[];
  expanded: boolean;
  onToggleExpanded: () => void;
  itemProps: (item: PlannedItem, extraClass: string) => ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  // Items whose food isn't found are skipped.
  const rows = items.flatMap((item) => {
    const food = findFood(item.foodId);
    return food ? [{ item, food }] : [];
  });
  const shown = expanded ? rows : rows.slice(0, PREVIEW);
  const hidden = rows.length - PREVIEW;
  return (
    <div className="cell-summary">
      <div className="summary-header">
        <span>
          <b className="tone-calories">{format(totals(items).kcal)}</b> kcal
        </span>
        <small>{rows.length === 1 ? "1 food" : `${rows.length} foods`}</small>
      </div>
      <MacroBar food={totals(items)} />
      {shown.map(({ item, food }) => (
        <button key={item.id} {...itemProps(item, "summary-row")}>
          <FoodImage food={food} size={28} />
          {displayName(food.name).title}
        </button>
      ))}
      {rows.length > PREVIEW && (
        <button
          className="summary-more"
          aria-expanded={expanded}
          onClick={(e) => {
            e.stopPropagation(); // don't clear the selection
            onToggleExpanded();
          }}
        >
          {expanded ? "Show less" : `+${hidden} more`}
        </button>
      )}
    </div>
  );
}
