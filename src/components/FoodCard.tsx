import type { ButtonHTMLAttributes } from "react";
import type { Food } from "../types";
import { displayName, foodTag, macroSplit } from "../foodDisplay";
import { FoodImage } from "./FoodImage";
import { MacroBar } from "./MacroBar";

// The card used in the Food Explorer and in the Weekly Planner's food tray.
// With `onAdd` it becomes the Explorer's compact card: a round + (or ✓) button at the top right.
export function FoodCard({
  food,
  subtitle,
  fullName = food.name,
  selected = false,
  linkedHover = false,
  onAdd,
  added = false,
  addLabel,
  dragId,
  ...button
}: {
  food: Food;
  subtitle?: string; // replaces the food's own subtitle, for a group of variants
  fullName?: string; // the tooltip
  selected?: boolean;
  linkedHover?: boolean;
  onAdd?: () => void; // shows the round + button
  added?: boolean; // the food is already in the meal: ✓ and an outline
  addLabel?: string; // the accessible name of the + / ✓ button
  dragId?: string; // makes the card draggable, carrying this food id
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const name = displayName(food.name);
  const compact = onAdd !== undefined;
  // The compact card shows a second line only for a group of variants ("3 varieties").
  const second = compact ? subtitle : (subtitle ?? name.subtitle);
  const tag = foodTag(food);
  return (
    <div
      className={`food-card ${compact ? "explorer-card" : ""} ${added ? "in-meal" : ""}`}
      draggable={dragId ? true : undefined}
      onDragStart={
        dragId
          ? (event) => {
              event.dataTransfer.setData(FOOD_DRAG_TYPE, dragId);
              event.dataTransfer.effectAllowed = "copy";
            }
          : undefined
      }
    >
      <button
        {...button}
        className={`food-open ${selected ? "selected" : ""} ${linkedHover ? "linked-hover" : ""}`}
        title={fullName}
      >
        <FoodImage food={food} />
        <span className="food-title">{name.title}</span>
        {second && <span className="food-subtitle">{second}</span>}
        <span className="food-facts">
          <span className="food-energy">
            <b>{Math.round(food.kcal)}</b> <small>{"kcal per 100 g"}</small>
          </span>
          {/* The compact card keeps a bar-sized gap for foods with no macro split. */}
          {compact && !macroSplit(food) ? <span className="bar-space" aria-hidden="true" /> : <MacroBar food={food} />}
          {tag && <span className={`food-tag tint-${tag.tone}`}>{tag.label}</span>}
        </span>
      </button>
      {compact && (
        <button
          type="button"
          className={`food-add ${added ? "added" : ""}`}
          aria-label={addLabel ?? `${added ? "Remove" : "Add"} ${food.name}`}
          aria-pressed={added}
          onClick={(event) => {
            event.stopPropagation();
            onAdd();
          }}
        >
          {added ? "✓" : "+"}
        </button>
      )}
    </div>
  );
}

// The drag-and-drop data type that carries a food id from a card to the meal builder.
export const FOOD_DRAG_TYPE = "application/x-mealora-food";
