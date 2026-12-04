import { useState } from "react";
import type { Meal } from "../types";
import { foods } from "../data/foods";

type Portion = {
  unit: (quantity: number) => string;
  kcal?: number;
  grams?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
};

const plural = (word: string) => (quantity: number) =>
  `${quantity} ${word}${quantity > 1 ? "s" : ""}`;

// Looked up by name so snacks already saved in the browser get the right details too.
// Only values we actually have are listed; unknown ones are left out of the editor.
function portionFor({ name, protein }: Meal): Portion {
  if (name === "Apple")
    return {
      unit: plural("medium apple"),
      kcal: 95,
      grams: 182,
      protein: 0.5,
      carbs: 25,
      fat: 0.3,
    };
  if (foods.some((food) => food.name === name))
    return { unit: (quantity) => `${quantity} × 100 g`, grams: 100 };
  return { unit: plural("serving"), protein };
}

export function PortionEditor({
  meal,
  close,
  apply,
  duplicate,
  remove,
}: {
  meal: Meal;
  close: () => void;
  apply: (quantity: number) => void;
  duplicate: () => void;
  remove: () => void;
}) {
  const [quantity, setQuantity] = useState(meal.quantity || 1);
  const portion = portionFor(meal);
  const kcal = portion.kcal ?? meal.kcal;
  const nutrition = (
    [
      ["P", portion.protein],
      ["C", portion.carbs],
      ["F", portion.fat],
    ] as const
  ).flatMap(([label, grams]) =>
    grams === undefined ? [] : [`${label} ${Number((grams * quantity).toFixed(1))} g`],
  );
  return (
    <div className="modal-backdrop portion-backdrop" role="dialog" aria-modal="true">
      <div className="portion-modal">
        <button className="portion-close" onClick={close} aria-label="Close">
          ×
        </button>
        <p className="eyebrow">MONDAY · SNACKS</p>
        <h2>A little more? A little less?</h2>
        <div className="portion-food">
          {meal.image && <img src={`/assets/${meal.image}`} alt={meal.name} />}
          <div>
            <h3>{meal.name}</h3>
            <p>
              {kcal * quantity} kcal
              {portion.grams ? ` · ${portion.grams * quantity} g` : ""}
            </p>
          </div>
        </div>
        <p className="portion-label">Portions</p>
        <div className="portion-controls">
          <button onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
          <b>{quantity}</b>
          <button onClick={() => setQuantity((value) => Math.min(2, value + 1))}>+</button>
          <span>{portion.unit(quantity)}</span>
        </div>
        {nutrition.length > 0 && <div className="portion-nutrition">{nutrition.join("　·　")}</div>}
        <div className="portion-secondary">
          <button onClick={duplicate}>Duplicate</button>
          <button className="remove" onClick={remove}>
            Remove
          </button>
        </div>
        <button className="portion-apply" onClick={() => apply(quantity)}>
          Apply changes →
        </button>
      </div>
    </div>
  );
}
