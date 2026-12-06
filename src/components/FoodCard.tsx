import type { ButtonHTMLAttributes } from "react";
import type { Food } from "../types";
import { displayName, foodTag } from "../foodDisplay";
import { FoodImage } from "./FoodImage";
import { MacroBar } from "./MacroBar";

// The card used in the Food Explorer and in the Weekly Planner's food tray.
export function FoodCard({
  food,
  subtitle,
  fullName = food.name,
  selected = false,
  favourite,
  onFavourite,
  ...button
}: {
  food: Food;
  subtitle?: string; // replaces the food's own subtitle, for a group of variants
  fullName?: string; // the tooltip
  selected?: boolean;
  favourite?: boolean;
  onFavourite?: () => void; // no heart without it
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const name = displayName(food.name);
  const second = subtitle ?? name.subtitle;
  const tag = foodTag(food);
  return (
    // The heart sits beside the card button, because a button can't contain another.
    <div className="food-card">
      <button {...button} className={`food-open ${selected ? "selected" : ""}`} title={fullName}>
        <FoodImage food={food} />
        <span className="food-title">{name.title}</span>
        {second && <span className="food-subtitle">{second}</span>}
        <span className="food-facts">
          <span className="food-energy">
            <b>{Math.round(food.kcal)}</b> <small>{"kcal per 100\u00a0g"}</small>
          </span>
          <MacroBar food={food} />
          {tag && <span className={`food-tag tint-${tag.tone}`}>{tag.label}</span>}
        </span>
      </button>
      {onFavourite && (
        <button
          className="food-heart"
          aria-label={favourite ? "Remove from favourites" : "Add to favourites"}
          title={favourite ? "Remove from favourites" : "Add to favourites"}
          aria-pressed={favourite}
          onClick={onFavourite}
        >
          {favourite ? "♥" : "♡"}
        </button>
      )}
    </div>
  );
}
