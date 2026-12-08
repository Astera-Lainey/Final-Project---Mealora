import { useState } from "react";
import {
  days,
  findFood,
  format,
  selectDayNutrition,
  selectItemNutrition,
  selectMealNutrition,
  selectNutritionGoalStatus,
} from "../nutrition";
import { useSelectionStore } from "../store/useSelectionStore";
import { useMealsStore } from "../store/useMealsStore";
import { useTargets } from "../store/useTargets";
import type { Day, PlannedItem } from "../types";
import { useChartBrush } from "../planner/useChartBrush";

const isDetailTileTarget = (target: EventTarget | null) =>
  target instanceof Element && target.closest(".detail-tile") !== null;

function ChartTile({ items }: { items: PlannedItem[] }) {
  const selectedIds = useSelectionStore((state) => state.selectedIds);
  const hover = useSelectionStore((state) => state.hover);
  const { setHover, select } = useSelectionStore.getState();
  const brush = useChartBrush(items, days.map((day) => day.id));
  const targets = useTargets();
  const maxKcal = Math.max(targets?.kcal ?? 0, ...days.map((day) => selectDayNutrition(items, day.id).kcal), 1);
  const chartMax = maxKcal * 1.12;
  const goalPosition = targets ? `calc(34px + ${(targets.kcal / chartMax) * 112}px)` : null;

  const selectDay = (day: Day) => {
    const ids = items.filter((item) => item.day === day).map((item) => item.id);
    select(ids, "replace");
  };

  return (
    <article className="planner-tile chart-tile card" aria-label="Weekly nutrition chart">
      <header className="tile-heading">
        <div>
          <p className="eyebrow pale">WEEK AT A GLANCE</p>
          <h2>Calories & macros</h2>
        </div>
        {targets ? <small>Daily target: {format(targets.kcal)} kcal</small> : <small>Set profile goals to show target</small>}
      </header>
      <div
        className={`chart-tile-plot ${brush.active ? "is-brushing" : ""}`}
        aria-label="Daily calories and macros"
        onPointerDown={brush.begin}
        onPointerMove={brush.move}
        onPointerUp={brush.end}
        onPointerCancel={brush.cancel}
      >
        {goalPosition && (
          <div className="chart-goal-line" style={{ bottom: goalPosition }}>
            <span>Goal</span>
          </div>
        )}
        {days.map((day) => {
          const nutrition = selectDayNutrition(items, day.id);
          const goalStatus = targets ? selectNutritionGoalStatus(nutrition, targets) : null;
          const isOver = Boolean(targets && nutrition.kcal > targets.kcal);
          const isSelected = items.some((item) => item.day === day.id && selectedIds.includes(item.id));
          const isHovered =
            hover?.day === day.id ||
            items.some(
              (item) =>
                item.day === day.id &&
                (item.id === hover?.itemId ||
                  item.foodId === hover?.foodId ||
                  hover?.foodIds?.includes(item.foodId)),
            );
          return (
            <button
              type="button"
              className={`chart-day ${isOver ? "over-goal" : ""} ${isSelected ? "linked-selected" : ""} ${isHovered ? "linked-hover" : ""} ${brush.previewDays.includes(day.id) ? "brush-preview" : ""}`}
              key={day.id}
              data-chart-day={day.id}
              data-goal-status={goalStatus?.kcal}
              aria-pressed={isSelected}
              onClick={(event) => {
                if (event.detail === 0) selectDay(day.id);
              }}
              onPointerEnter={() => setHover({ day: day.id })}
              onPointerLeave={(event) => {
                if (
                  useSelectionStore.getState().hover?.day === day.id &&
                  !isDetailTileTarget(event.relatedTarget)
                ) {
                  setHover(null);
                }
              }}
              aria-label={`${day.name}: ${format(nutrition.kcal)} kcal${targets ? ` against ${format(targets.kcal)} kcal target` : ""}`}
            >
              <span className="chart-kcal">{format(nutrition.kcal)}</span>
              <span className="chart-day-track">
                <span
                  className="chart-day-bar"
                  style={{ height: `${Math.min(100, (nutrition.kcal / chartMax) * 100)}%` }}
                />
              </span>
              <b>{day.id}</b>
              <small>P {Math.round(nutrition.protein)} · C {Math.round(nutrition.carbs)} · F {Math.round(nutrition.fat)} g</small>
            </button>
          );
        })}
      </div>
      <p className="chart-brush-feedback" aria-live="polite">
        {brush.active
          ? `Selecting ${days.find((day) => day.id === brush.previewDays[0])?.name}–${days.find((day) => day.id === brush.previewDays.at(-1))?.name}. Release to select.`
          : "Click a day or drag across days to select planned items."}
      </p>
      <p className="chart-legend">
        <span><i className="legend-kcal" /> kcal</span>
        <span><i className="legend-over" /> over target</span>
        {goalPosition && <span><i className="legend-goal" /> daily target</span>}
      </p>
    </article>
  );
}

function ItemDetails({ item }: { item: PlannedItem }) {
  const food = findFood(item.foodId);
  const nutrition = selectItemNutrition(item);
  const selectedIds = useSelectionStore((state) => state.selectedIds);
  const hover = useSelectionStore((state) => state.hover);
  const { toggle, setHover } = useSelectionStore.getState();
  if (!food) return null;
  const highlighted = hover?.itemId
    ? hover.itemId === item.id
    : hover?.foodId === item.foodId || hover?.foodIds?.includes(item.foodId);

  return (
    <button
      type="button"
      className={`detail-item ${selectedIds.includes(item.id) ? "linked-selected" : ""} ${highlighted ? "linked-hover" : ""}`}
      onClick={() => toggle(item.id)}
      onPointerEnter={() => setHover({ itemId: item.id, foodId: item.foodId, day: item.day })}
      onPointerLeave={() => {
        if (useSelectionStore.getState().hover?.itemId === item.id) setHover(null);
      }}
      aria-pressed={selectedIds.includes(item.id)}
    >
      <span className="detail-item-title">
        <b>{food.name}</b>
        <small>{item.day} · {item.slot}</small>
      </span>
      <span>{item.grams} g</span>
      <span>{format(nutrition.kcal)} kcal</span>
      <small>P {nutrition.protein.toFixed(1)} · C {nutrition.carbs.toFixed(1)} · F {nutrition.fat.toFixed(1)} g</small>
    </button>
  );
}

function DetailTile({ items }: { items: PlannedItem[] }) {
  const selectedIds = useSelectionStore((state) => state.selectedIds);
  const hover = useSelectionStore((state) => state.hover);
  const meals = useMealsStore((state) => state.meals);
  const meal = hover?.mealId ? meals.find((entry) => entry.id === hover.mealId) : undefined;
  const mealNutrition = meal ? selectMealNutrition(meal) : null;
  const selected = items.filter((item) => selectedIds.includes(item.id));
  const dayOnlyHover =
    Boolean(hover?.day) &&
    !hover?.itemId &&
    !hover?.foodId &&
    !hover?.foodIds?.length &&
    !hover?.mealId;
  const hoveredItems = !selected.length
    ? items.filter((item) => {
        if (hover?.itemId) return item.id === hover.itemId;
        if (hover?.foodId) return item.foodId === hover.foodId;
        if (hover?.foodIds?.length) return hover.foodIds.includes(item.foodId);
        return dayOnlyHover && item.day === hover?.day;
      })
    : [];
  const visibleItems = selected.length ? selected : hoveredItems;

  return (
    <article
      className="planner-tile detail-tile card"
      aria-label="Selected item details"
      onPointerLeave={() => {
        if (useSelectionStore.getState().hover) {
          useSelectionStore.getState().setHover(null);
        }
      }}
    >
      <header className="tile-heading">
        <div>
          <p className="eyebrow pale">{selected.length ? "YOUR SELECTION" : "ITEM DETAILS"}</p>
          <h2>{selected.length ? `${selected.length} selected` : meal ? meal.name : "Selected items"}</h2>
        </div>
      </header>
      {meal && mealNutrition ? (
        <div className="meal-detail">
          <div className="meal-detail-total">
            <b>{format(mealNutrition.kcal)} kcal</b>
            <span>{meal.ingredients.length} ingredients</span>
          </div>
          <p className="meal-detail-macros" aria-label="Protein, carbohydrate and fat totals">
            P {mealNutrition.protein.toFixed(1)} g · C {mealNutrition.carbs.toFixed(1)} g · G{" "}
            {mealNutrition.fat.toFixed(1)} g
          </p>
          <ul>
            {meal.ingredients.map((ingredient) => {
              const food = findFood(ingredient.foodId);
              return food ? (
                <li
                  key={ingredient.foodId}
                  className={hover?.foodIds?.includes(food.id) ? "linked-hover" : ""}
                  onPointerEnter={() =>
                    useSelectionStore.getState().setHover({ mealId: meal.id, foodIds: [food.id] })
                  }
                >
                  <span>{food.name}</span>
                  <b>{ingredient.grams} g</b>
                </li>
              ) : null;
            })}
          </ul>
        </div>
      ) : visibleItems.length ? (
        <div className="detail-items">
          {visibleItems.map((item) => <ItemDetails item={item} key={item.id} />)}
        </div>
      ) : hover?.foodId ? (
        <p className="tile-empty">This food is not in the current plan yet.</p>
      ) : (
        <p className="tile-empty">Select or hover a planned item, food, or chart day to see its details.</p>
      )}
    </article>
  );
}

export function PlannerTiles({ items }: { items: PlannedItem[] }) {
  const [chartVisible, setChartVisible] = useState(true);
  const [detailVisible, setDetailVisible] = useState(true);

  return (
    <section className="planner-tiles">
      <div className="tile-container-controls" aria-label="Planner secondary views">
        <strong>Planner tiles</strong>
        <button type="button" aria-pressed={chartVisible} onClick={() => setChartVisible((visible) => !visible)}>
          {chartVisible ? "Hide chart" : "Show chart"}
        </button>
        <button type="button" aria-pressed={detailVisible} onClick={() => setDetailVisible((visible) => !visible)}>
          {detailVisible ? "Hide details" : "Show details"}
        </button>
      </div>
      <div className="planner-tile-grid">
        {chartVisible && <ChartTile items={items} />}
        {detailVisible && <DetailTile items={items} />}
      </div>
    </section>
  );
}
