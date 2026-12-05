import { useState } from "react";
import type { PlannedItem } from "../types";
import { days, findFood, format, slots, totals } from "../nutrition";
import { FoodImage } from "../components/FoodImage";

const STEP = 10;
const MIN_GRAMS = 10;
const MAX_GRAMS = 1000;
const round = (grams: number) => Math.round(grams * 1e6) / 1e6;

export function PortionEditor({
  item,
  close,
  apply,
  addOneMore,
  remove,
}: {
  item: PlannedItem;
  close: () => void;
  apply: (grams: number) => void;
  addOneMore: (servingGrams: number) => void;
  remove: () => void;
}) {
  // Kept here until "Apply changes", so each press of + or − isn't its own undo step.
  const [grams, setGrams] = useState(item.grams);
  const food = findFood(item.foodId);
  if (!food) return null;
  const nutrition = totals([{ foodId: food.id, grams }]);
  const day = days.find((d) => d.id === item.day)?.name;
  const slot = slots.find((s) => s.id === item.slot)?.label;
  return (
    <div className="modal-backdrop portion-backdrop" role="dialog" aria-modal="true">
      <div className="portion-modal">
        <button className="portion-close" onClick={close} aria-label="Close">
          ×
        </button>
        <p className="eyebrow">{`${day} · ${slot}`.toUpperCase()}</p>
        <h2>A little more? A little less?</h2>
        <div className="portion-food">
          <FoodImage food={food} size={88} />
          <div>
            <h3>{food.name}</h3>
            <p>
              <span className="tone-calories">{format(nutrition.kcal)} kcal</span> · {grams} g
            </p>
          </div>
        </div>
        <p className="portion-label">Portion</p>
        <div className="portion-controls">
          <button
            onClick={() =>
              setGrams((value) => Math.max(Math.min(value, MIN_GRAMS), round(value - STEP)))
            }
          >
            −
          </button>
          <b>{grams} g</b>
          <button
            onClick={() =>
              setGrams((value) => Math.max(value, Math.min(MAX_GRAMS, round(value + STEP))))
            }
          >
            +
          </button>
          <span>One serving is {food.servingGrams} g</span>
        </div>
        <div className="portion-nutrition">
          <span className="tone-protein">P {nutrition.protein.toFixed(1)} g</span>　·　
          <span className="tone-carbs">C {nutrition.carbs.toFixed(1)} g</span>　·　
          <span className="tone-fat">F {nutrition.fat.toFixed(1)} g</span>
        </div>
        <div className="portion-secondary">
          <button onClick={() => addOneMore(food.servingGrams)}>Add one more</button>
          <button className="remove" onClick={remove}>
            Remove
          </button>
        </div>
        <button className="portion-apply" onClick={() => apply(grams)}>
          Apply changes →
        </button>
      </div>
    </div>
  );
}
