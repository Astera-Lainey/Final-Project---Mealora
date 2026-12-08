import { useState, type FocusEvent } from "react";
import type { PlannedItem } from "../types";
import {
  calcDayNutrition,
  calcItemNutrition,
  calcSlotNutrition,
  days,
  findFood,
  format,
  slots,
} from "../nutrition";
import { FoodImage } from "../components/FoodImage";
import { NumberInput } from "../components/NumberInput";

const STEP = 10;
const MIN_GRAMS = 10;
const MAX_GRAMS = 1000;
const round = (grams: number) => Math.round(grams * 1e6) / 1e6;

export function PortionEditor({
  item,
  items,
  close,
  commit,
  apply,
  addOneMore,
  remove,
}: {
  item: PlannedItem;
  items: PlannedItem[];
  close: () => void;
  commit: (grams: number) => void;
  apply: (grams: number) => void;
  addOneMore: (servingGrams: number) => void;
  remove: () => void;
}) {
  // Keep a draft so repeated +/- adjustments can be committed as one undo step.
  const [gramsText, setGramsText] = useState(String(item.grams));
  const food = findFood(item.foodId);
  if (!food) return null;
  const parsedGrams = gramsText.trim() === "" ? Number.NaN : Number(gramsText);
  const validGrams =
    Number.isFinite(parsedGrams) && parsedGrams >= MIN_GRAMS && parsedGrams <= MAX_GRAMS;
  const grams = validGrams ? parsedGrams : item.grams;
  const nutrition = calcItemNutrition({ ...item, grams });
  const previewItems = items.map((planned) =>
    planned.id === item.id ? { ...planned, grams } : planned,
  );
  const slotTotals = calcSlotNutrition(previewItems, item.day, item.slot);
  const dayTotals = calcDayNutrition(previewItems, item.day);
  const day = days.find((d) => d.id === item.day)?.name;
  const slot = slots.find((s) => s.id === item.slot)?.label;
  const setGrams = (value: number) => setGramsText(String(value));
  const commitDraft = () => {
    if (!validGrams) {
      setGramsText(String(item.grams));
      return;
    }
    const confirmedGrams = round(parsedGrams);
    setGramsText(String(confirmedGrams));
    commit(confirmedGrams);
  };
  const commitOnInputBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (
      event.relatedTarget instanceof HTMLElement &&
      event.relatedTarget.dataset.portionAdjustment === "true"
    ) {
      return;
    }
    commitDraft();
  };
  const commitOnDialogBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (
      (nextTarget instanceof HTMLElement && nextTarget.dataset.portionAdjustment === "true") ||
      (nextTarget instanceof Node && event.currentTarget.contains(nextTarget))
    ) {
      return;
    }
    commitDraft();
  };
  const confirm = () => {
    if (!validGrams) {
      apply(item.grams);
      return;
    }
    apply(round(parsedGrams));
  };
  return (
    <div className="modal-backdrop portion-backdrop" role="dialog" aria-modal="true">
      <div className="portion-modal" onBlur={commitOnDialogBlur}>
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
          <label className="portion-grams">
            <span>Amount (g)</span>
            <NumberInput
              min={MIN_GRAMS}
              max={MAX_GRAMS}
              value={gramsText}
              onChange={setGramsText}
              onBlur={commitOnInputBlur}
            />
          </label>
          <button
            data-portion-adjustment="true"
            onClick={() => setGrams(Math.max(MIN_GRAMS, round(grams - STEP)))}
            aria-label="Decrease portion by 10 grams"
          >
            −
          </button>
          <b>{grams} g</b>
          <button
            data-portion-adjustment="true"
            onClick={() => setGrams(Math.min(MAX_GRAMS, round(grams + STEP)))}
            aria-label="Increase portion by 10 grams"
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
        {!validGrams && gramsText.trim() !== "" && (
          <p className="error" role="alert">
            Enter an amount between {MIN_GRAMS} and {MAX_GRAMS} g.
          </p>
        )}
        <div className="portion-preview" aria-live="polite">
          <span>
            {slot}: <b>{format(slotTotals.kcal)} kcal</b> · P {slotTotals.protein.toFixed(1)} g · C{" "}
            {slotTotals.carbs.toFixed(1)} g · F {slotTotals.fat.toFixed(1)} g
          </span>
          <span>
            {day}: <b>{format(dayTotals.kcal)} kcal</b> · P {dayTotals.protein.toFixed(1)} g · C{" "}
            {dayTotals.carbs.toFixed(1)} g · F {dayTotals.fat.toFixed(1)} g
          </span>
        </div>
        <div className="portion-secondary">
          <button onClick={() => addOneMore(food.servingGrams)}>Add one more</button>
          <button className="remove" onClick={remove}>
            Remove
          </button>
        </div>
        <button className="portion-apply" onClick={confirm}>
          Apply changes →
        </button>
      </div>
    </div>
  );
}
