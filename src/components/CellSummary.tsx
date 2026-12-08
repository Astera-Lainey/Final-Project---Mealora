import { Fragment, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { NutritionTotals, PlannedItem } from "../types";
import { displayName } from "../foodDisplay";
import { findFood, format } from "../nutrition";
import { FoodImage } from "./FoodImage";
import { MacroBar } from "./MacroBar";

const PREVIEW = 3; // rows shown while collapsed

// A compact view of a crowded planner cell: its total, one macro bar and a short list of foods.
export function CellSummary({
  items,
  nutrition,
  expanded,
  onToggleExpanded,
  itemProps,
  renderPortionHandle,
  insertBefore = null,
}: {
  items: PlannedItem[];
  nutrition: NutritionTotals;
  expanded: boolean;
  onToggleExpanded: () => void;
  itemProps: (item: PlannedItem, extraClass: string) => ButtonHTMLAttributes<HTMLButtonElement>;
  renderPortionHandle: (item: PlannedItem, name: string) => ReactNode;
  // While items are dragged over this cell: the id of the row the insertion line goes before,
  // or "end" (also used when that row is hidden behind "+N more").
  insertBefore?: string | null;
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
          <b className="tone-calories">{format(nutrition.kcal)}</b> kcal
        </span>
        <small>{rows.length === 1 ? "1 food" : `${rows.length} foods`}</small>
      </div>
      <MacroBar food={nutrition} />
      {shown.map(({ item, food }) => (
        <Fragment key={item.id}>
          {insertBefore === item.id && <div className="insert-line" />}
          <div className="planned-item-wrap summary-item-wrap">
            <button {...itemProps(item, "summary-row")}>
              <FoodImage food={food} size={28} />
              {displayName(food.name).title}
            </button>
            {renderPortionHandle(item, food.name)}
          </div>
        </Fragment>
      ))}
      {insertBefore !== null && !shown.some(({ item }) => item.id === insertBefore) && (
        <div className="insert-line" />
      )}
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
