import { useEffect } from "react";
import type { Food } from "../types";
import { displayName, type FoodGroup } from "../foodDisplay";
import { FoodImage } from "./FoodImage";

// Lets the user pick the exact food behind a grouped card.
export function VariantPicker({
  group,
  selected,
  favourites,
  pick,
  toggleFavourite,
  close,
}: {
  group: FoodGroup;
  selected: string[];
  favourites: string[];
  pick: (food: Food) => void;
  toggleFavourite: (id: string) => void;
  close: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  const { title } = displayName(group.foods[0].name);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="portion-modal variant-modal">
        <button className="portion-close" onClick={close} aria-label="Close" autoFocus>
          ×
        </button>
        <p className="eyebrow">{`${group.foods.length} VARIETIES`}</p>
        <h2>{title}</h2>
        <ul>
          {group.foods.map((food) => {
            const favourite = favourites.includes(food.id);
            return (
              <li key={food.id}>
                <button
                  className={`variant ${selected.includes(food.id) ? "selected" : ""}`}
                  title={food.name}
                  onClick={() => pick(food)}
                >
                  <FoodImage food={food} size={44} />
                  <span>
                    <b>{displayName(food.name).subtitle || "Plain"}</b>
                    <small>{`${Math.round(food.kcal)} kcal per 100\u00a0g`}</small>
                  </span>
                </button>
                <button
                  className="food-heart"
                  aria-label={favourite ? "Remove from favourites" : "Add to favourites"}
                  aria-pressed={favourite}
                  onClick={() => toggleFavourite(food.id)}
                >
                  {favourite ? "♥" : "♡"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
