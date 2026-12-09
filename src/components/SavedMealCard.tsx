import { useCallback, useState } from "react";
import type { SavedMeal } from "../types";
import { displayName } from "../foodDisplay";
import { findFood, format, selectMealNutrition } from "../nutrition";
import { MEAL_NAME_LIMIT, mealNameError } from "../mealNames";
import { MealIcon } from "./MealIcon";
import { MacroBar } from "./MacroBar";
import { ContextMenu } from "./ContextMenu";

const SHOWN_INGREDIENTS = 4;

// One saved meal: picture and name, its ingredients, its totals, and the actions.
export function SavedMealCard({
  meal,
  onAddToPlanner,
  onEdit,
  onRename,
  onDuplicate,
  onDelete,
}: {
  meal: SavedMeal;
  onAddToPlanner: () => void;
  onEdit: () => void;
  onRename: (name: string) => void; // only called with a valid, trimmed name
  onDuplicate: () => void;
  onDelete: () => void; // the page asks for confirmation
}) {
  const nutrition = selectMealNutrition(meal);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const closeMenu = useCallback(() => setMenuAt(null), []);
  const [renaming, setRenaming] = useState(false);
  const [text, setText] = useState("");
  const error = renaming ? mealNameError(text) : "";

  const titles = meal.ingredients.flatMap((ingredient) => {
    const food = findFood(ingredient.foodId);
    return food ? [displayName(food.name).title] : [];
  });
  const ingredientLine =
    titles.slice(0, SHOWN_INGREDIENTS).join(" · ") +
    (titles.length > SHOWN_INGREDIENTS ? ` · +${titles.length - SHOWN_INGREDIENTS} more` : "");

  const finishRename = (save: boolean) => {
    if (save && !mealNameError(text)) onRename(text.trim());
    setRenaming(false);
  };

  return (
    <article className="saved-meal">
      <div className="saved-meal-top">
        <MealIcon size={48} />
        {renaming ? (
          <div className="saved-meal-rename">
            <input
              className="rename-input"
              value={text}
              maxLength={MEAL_NAME_LIMIT}
              autoFocus
              aria-label="Meal name"
              aria-invalid={!!error}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => finishRename(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter") finishRename(true);
                if (e.key === "Escape") finishRename(false); // keep the old name
              }}
            />
            {error && (
              <small className="error" role="alert">
                {error}
              </small>
            )}
          </div>
        ) : (
          <h3 title={meal.name}>{meal.name}</h3>
        )}
        <button
          className="saved-meal-more"
          aria-label={`More actions for ${meal.name}`}
          aria-haspopup="menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setMenuAt({ x: box.right - 200, y: box.bottom + 6 });
          }}
        >
          ⋯
        </button>
      </div>
      <p className="saved-meal-ingredients">{ingredientLine || "No ingredients"}</p>
      <b className="saved-meal-kcal">{format(nutrition.kcal)} kcal</b>
      <MacroBar food={nutrition} />
      <p className="saved-meal-macros">
        <span className="tone-protein">P {format(nutrition.protein)} g</span>
        {" · "}
        <span className="tone-carbs">C {format(nutrition.carbs)} g</span>
        {" · "}
        <span className="tone-fat">F {format(nutrition.fat)} g</span>
      </p>
      <div className="saved-meal-actions">
        <button className="pill orange-bg" onClick={onAddToPlanner}>
          Add to planner
        </button>
        <button className="pill secondary" onClick={onEdit}>
          Edit
        </button>
      </div>
      {menuAt && (
        <ContextMenu
          x={menuAt.x}
          y={menuAt.y}
          close={closeMenu}
          items={[
            {
              label: "Rename",
              onSelect: () => {
                setText(meal.name);
                setRenaming(true);
              },
            },
            { label: "Duplicate", onSelect: onDuplicate },
            { label: "Delete", danger: true, onSelect: onDelete },
          ]}
        />
      )}
    </article>
  );
}
