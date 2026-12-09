import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NumberInput } from "../components/NumberInput";
import { MacroBar } from "../components/MacroBar";
import { MealPlacementDialog } from "../components/MealPlacementDialog";
import { usePlanStore } from "../store/usePlanStore";
import { useViewStore } from "../store/useViewStore";
import { addedLabel, addedMealLabel } from "../planner/labels";
import { FOOD_CATEGORIES, type Food, type FoodCategory, type Ingredient, type Page } from "../types";
import { searchFoods } from "../data/foods";
import { FoodCard, FOOD_DRAG_TYPE } from "../components/FoodCard";
import { FoodImage } from "../components/FoodImage";
import { SavedMealCard } from "../components/SavedMealCard";
import { MEAL_NAME_LIMIT, autoMealName, mealNameError } from "../mealNames";
import { VariantPicker } from "../components/VariantPicker";
import { ConfirmModal } from "../components/ConfirmModal";
import { GROUP_VARIANTS } from "../data/foodImages";
import {
  displayName,
  dominantTone,
  groupFoods,
  groupSubtitle,
  type FoodGroup,
} from "../foodDisplay";
import { useMealsStore } from "../store/useMealsStore";
import { findFood, format, selectMealNutrition, totals } from "../nutrition";

// The dataset has thousands of foods, so only the first cards are drawn.
const GRID_LIMIT = 60;
const NUTRIENTS = [
  { key: "kcal", label: "Calories (kcal)", short: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein (g)", short: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs (g)", short: "Carbs", unit: "g" },
  { key: "fat", label: "Fat (g)", short: "Fat", unit: "g" },
] as const;
type Nutrient = (typeof NUTRIENTS)[number]["key"];
type FoodRanges = Record<Nutrient, { min: string; max: string }>;
const EMPTY_RANGES: FoodRanges = {
  kcal: { min: "", max: "" },
  protein: { min: "", max: "" },
  carbs: { min: "", max: "" },
  fat: { min: "", max: "" },
};
type Sort = "name" | "protein" | "kcal";
const SORTS: { value: Sort; label: string }[] = [
  { value: "name", label: "Name A–Z" },
  { value: "protein", label: "Most protein" },
  { value: "kcal", label: "Fewest kcal" },
];
const MEAL_GRAMS_STEP = 10; // the − and + buttons of an ingredient
const MIN_MEAL_GRAMS = 10;
const MAX_MEAL_GRAMS = 5000;
const START_GRAMS = 100; // a food added with its + starts at 100 g

const categories: ("All foods" | FoodCategory)[] = ["All foods", ...FOOD_CATEGORIES];

export function Explorer({
  go,
  focus = "foods",
}: {
  go: (p: Page) => void;
  focus?: "foods" | "meals";
}) {
  const [filter, setFilter] = useState<"All foods" | FoodCategory>("All foods");
  const [search, setSearch] = useState("");
  const [ranges, setRanges] = useState<FoodRanges>(EMPTY_RANGES);
  const [sort, setSort] = useState<Sort>("name");
  const [filtersOpen, setFiltersOpen] = useState(false); // the "Nutrient filters" popover
  const filterBox = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(GRID_LIMIT);
  // The meal being built. Grams stay as text while typing, so a cleared box stays empty.
  type DraftIngredient = { foodId: string; grams: string };
  const [draft, setDraft] = useState<DraftIngredient[]>([]);
  const [mealName, setMealName] = useState("");
  const [editingMealId, setEditingMealId] = useState<string | null>(null); // null = a new meal
  const [placingMealId, setPlacingMealId] = useState<string | null>(null); // "Add to planner"
  const [placingFood, setPlacingFood] = useState<Food | null>(null);
  // "Save and add to planner": the meal that was just saved, waiting for a slot.
  const [placingNew, setPlacingNew] = useState<{ name: string; ingredients: Ingredient[] } | null>(
    null,
  );
  const selected = draft.map((ingredient) => ingredient.foodId); // food ids, in the order picked
  const inMeal = new Set(selected);
  const [detail, setDetail] = useState<Food | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [dropActive, setDropActive] = useState(false); // a food is dragged over the drop zone
  const [openGroup, setOpenGroup] = useState<FoodGroup | null>(null); // its variants are shown
  const closeGroup = useCallback(() => setOpenGroup(null), []);
  const [mealToDelete, setMealToDelete] = useState<string | null>(null); // id awaiting confirmation
  const cancelDelete = useCallback(() => setMealToDelete(null), []);
  const meals = useMealsStore((s) => s.meals);
  const saveMeal = useMealsStore((s) => s.saveMeal);
  const updateMeal = useMealsStore((s) => s.updateMeal);
  const duplicateMeal = useMealsStore((s) => s.duplicateMeal);
  const deleteMeal = useMealsStore((s) => s.deleteMeal);
  useEffect(() => {
    if (focus !== "meals") return;
    const frame = requestAnimationFrame(() =>
      document.getElementById("my-meals")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [focus]);
  // The nutrient popover closes on a click outside it, or on Escape.
  useEffect(() => {
    if (!filtersOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!filterBox.current?.contains(event.target as Node)) setFiltersOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setFiltersOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [filtersOpen]);
  const category: FoodCategory | "all" = filter === "All foods" ? "all" : filter;
  const invalidRange = NUTRIENTS.some(({ key }) => {
    const min = ranges[key].min.trim();
    const max = ranges[key].max.trim();
    return min !== "" && max !== "" && Number(min) > Number(max);
  });
  // One pill per bound that is set, e.g. "Protein ≥ 10 g".
  const activeFilters = NUTRIENTS.flatMap(({ key, short, unit }) =>
    (["min", "max"] as const).flatMap((bound) => {
      const value = ranges[key][bound].trim();
      return value === ""
        ? []
        : [{ key, bound, text: `${short} ${bound === "min" ? "≥" : "≤"} ${value} ${unit}` }];
    }),
  );
  const hasActiveRanges = activeFilters.length > 0;
  const matching = useMemo(() => {
    if (invalidRange) return [];
    return searchFoods({ query: search, category })
      .filter((food) =>
        NUTRIENTS.every(({ key }) => {
          const min = ranges[key].min.trim();
          const max = ranges[key].max.trim();
          return (
            (min === "" || food[key] >= Number(min)) && (max === "" || food[key] <= Number(max))
          );
        }),
      )
      .sort((a, b) => {
        const order =
          sort === "name"
            ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
            : sort === "protein"
              ? b.protein - a.protein // most first
              : a.kcal - b.kcal; // fewest first
        return order || a.id.localeCompare(b.id);
      });
  }, [category, invalidRange, ranges, search, sort]);
  useEffect(() => {
    setVisibleCount(GRID_LIMIT);
  }, [category, ranges, search, sort]);
  const grouping = GROUP_VARIANTS && !search.trim() && !hasActiveRanges && sort === "name";
  const groups: FoodGroup[] = useMemo(
    () =>
      grouping ? groupFoods(matching) : matching.map((food) => ({ key: food.id, foods: [food] })),
    [grouping, matching],
  );
  const shown = groups.slice(0, visibleCount);
  // The ingredients with their foods, and their live totals (grams that aren't a number count as 0).
  const rows = draft.flatMap((ingredient) => {
    const food = findFood(ingredient.foodId);
    return food ? [{ ...ingredient, food }] : [];
  });
  const draftTotals = totals(rows.map((r) => ({ foodId: r.foodId, grams: Number(r.grams) || 0 })));
  // The name is optional: without one the meal is named after its first ingredients.
  const nameError = mealNameError(mealName, { allowEmpty: true });
  const draftValid = nameError === "" && rows.length > 0 && rows.every((r) => Number(r.grams) > 0);
  const finalName = () =>
    mealName.trim() ||
    autoMealName(rows.map(({ food }) => displayName(food.name).title));
  // The + on a card: the food joins the meal at 100 g. The ✓ takes it out again.
  const addToMeal = (id: string) => {
    setJustSaved(false);
    setDraft((list) =>
      list.some((i) => i.foodId === id) ? list : [...list, { foodId: id, grams: String(START_GRAMS) }],
    );
  };
  const removeFromMeal = (id: string) => {
    setJustSaved(false);
    setDraft((list) => list.filter((i) => i.foodId !== id));
  };
  const toggle = (id: string) => (inMeal.has(id) ? removeFromMeal(id) : addToMeal(id));
  const setGrams = (foodId: string, grams: string) =>
    setDraft((list) => list.map((i) => (i.foodId === foodId ? { ...i, grams } : i)));
  // − and + change an amount by 10 g, and never take it below 10 g.
  const stepGrams = (foodId: string, direction: 1 | -1) =>
    setDraft((list) =>
      list.map((i) =>
        i.foodId === foodId
          ? {
              ...i,
              grams: String(
                Math.min(
                  MAX_MEAL_GRAMS,
                  Math.max(MIN_MEAL_GRAMS, (Number(i.grams) || 0) + direction * MEAL_GRAMS_STEP),
                ),
              ),
            }
          : i,
      ),
    );
  const clearDraft = () => {
    setDraft([]);
    setMealName("");
    setEditingMealId(null);
  };
  // A click on a card shows the food's details; a second click closes them.
  const clickFood = (food: Food) => setDetail(detail?.id === food.id ? null : food);
  // Saves the meal being built: a new one, or the changes to the meal being edited.
  const saveDraft = () => {
    if (!draftValid) return;
    const ingredients = rows.map((r) => ({ foodId: r.foodId, grams: Number(r.grams) }));
    const name = finalName();
    if (editingMealId) updateMeal(editingMealId, { name, ingredients });
    else saveMeal(name, ingredients);
    clearDraft();
    setJustSaved(true);
    return ingredients;
  };
  // Saves, then asks where in the planner it goes (the planner needs a slot as well as a day).
  const saveAndAddToPlanner = () => {
    const name = finalName();
    const ingredients = saveDraft();
    if (ingredients) setPlacingNew({ name, ingredients });
  };
  // "Edit": the builder opens again with the meal's name and ingredients.
  const startEdit = (meal: {
    id: string;
    name: string;
    ingredients: { foodId: string; grams: number }[];
  }) => {
    setDraft(meal.ingredients.map((i) => ({ foodId: i.foodId, grams: String(i.grams) })));
    setMealName(meal.name);
    setEditingMealId(meal.id);
    setDetail(null);
    setJustSaved(false);
    setTimeout(
      () =>
        document
          .getElementById("meal-creator")
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      0,
    );
  };
  // Values are per 100 g, shown with at most one decimal.
  const amount = (value: number) => Math.round(value * 10) / 10;
  return (
    <>
      <header className="explorer-header">
        <h1>{focus === "meals" ? "My Meals" : "Food Explorer"}</h1>
        <p className="explorer-count">{`${format(matching.length)} foods · per 100 g`}</p>
      </header>
      <section className="explorer-layout">
        <main>
          <label className="explorer-search">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="6" stroke="currentColor" strokeWidth="2" />
              <path d="M13 13l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="sr-only">Search foods</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search foods, e.g. chicken, oats, yogurt"
            />
          </label>
          <div className="explorer-toolbar">
            <div className="chip-row" role="group" aria-label="Food category">
              {categories.map((c) => (
                <button
                  className={`chip ${filter === c ? "active" : ""}`}
                  aria-pressed={filter === c}
                  onClick={() => {
                    setFilter(c);
                    setDetail(null);
                  }}
                  key={c}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="toolbar-controls">
              <div className="filter-popover-box" ref={filterBox}>
                <button
                  className={`toolbar-btn ${hasActiveRanges ? "has-filters" : ""}`}
                  aria-haspopup="dialog"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  Nutrient filters
                </button>
                {filtersOpen && (
                  <div className="filter-popover" role="dialog" aria-label="Nutrient filters">
                    <h3>Nutrition per 100 g</h3>
                    {NUTRIENTS.map(({ key, label }) => (
                      <div className="nutrient-range" key={key}>
                        <span>{label}</span>
                        {(["min", "max"] as const).map((bound) => (
                          <label key={bound}>
                            <span className="sr-only">
                              {bound === "min" ? "Minimum" : "Maximum"} {label}
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={ranges[key][bound]}
                              placeholder={bound === "min" ? "Min" : "Max"}
                              onChange={(event) =>
                                setRanges((current) => ({
                                  ...current,
                                  [key]: { ...current[key], [bound]: event.target.value },
                                }))
                              }
                            />
                          </label>
                        ))}
                      </div>
                    ))}
                    {invalidRange && (
                      <p className="filter-error" role="alert">
                        Each minimum must be less than or equal to its maximum.
                      </p>
                    )}
                  </div>
                )}
              </div>
              <label className="sort-select">
                <span>Sort</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                  {SORTS.map(({ value, label }) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {hasActiveRanges && (
            <div className="active-filters" aria-label="Active filters">
              {activeFilters.map(({ key, bound, text }) => (
                <button
                  className="filter-pill"
                  key={`${key}-${bound}`}
                  aria-label={`Remove filter ${text}`}
                  onClick={() =>
                    setRanges((current) => ({
                      ...current,
                      [key]: { ...current[key], [bound]: "" },
                    }))
                  }
                >
                  {text} <span aria-hidden="true">×</span>
                </button>
              ))}
              <button className="clear-all" onClick={() => setRanges(EMPTY_RANGES)}>
                Clear all
              </button>
            </div>
          )}
          {shown.length === 0 && (
            <p className="section-copy">
              {invalidRange ? "Check the nutrient ranges." : "No foods to show yet."}
            </p>
          )}
          <div className="food-grid">
            {shown.map((group) => {
              const food = group.foods[0];
              if (group.foods.length > 1) {
                const anyAdded = group.foods.some((variant) => inMeal.has(variant.id));
                return (
                  <FoodCard
                    key={group.key}
                    food={food}
                    subtitle={groupSubtitle(group)}
                    fullName={group.foods.map((variant) => variant.name).join("\n")}
                    selected={false}
                    added={anyAdded}
                    addLabel={`Choose a variety of ${displayName(food.name).title}`}
                    aria-haspopup="dialog"
                    onClick={() => setOpenGroup(group)}
                    onAdd={() => setOpenGroup(group)} // which variety? the picker asks
                  />
                );
              }
              return (
                <FoodCard
                  key={food.id}
                  food={food}
                  added={inMeal.has(food.id)}
                  addLabel={`${inMeal.has(food.id) ? "Remove" : "Add"} ${displayName(food.name).title} ${inMeal.has(food.id) ? "from" : "to"} the meal`}
                  dragId={food.id}
                  onClick={() => clickFood(food)}
                  onAdd={() => toggle(food.id)}
                />
              );
            })}
          </div>
          {shown.length > 0 && visibleCount < groups.length && (
            <button
              className="show-more-foods"
              onClick={() => setVisibleCount((count) => count + GRID_LIMIT)}
            >
              Show more foods ({groups.length - visibleCount} remaining)
            </button>
          )}
        </main>
        <aside className="explorer-side">
          {detail && (
            <section className="food-detail card">
              <button className="detail-close" aria-label="Close details" onClick={() => setDetail(null)}>
                ×
              </button>
              <p className="eyebrow pale">FOOD, A LITTLE CLOSER</p>
              <FoodImage food={detail} size={104} />
              <h2 title={detail.name}>{displayName(detail.name).title}</h2>
              {displayName(detail.name).title !== detail.name && <p>{detail.name}</p>}
              <p>{`${detail.category} · per 100\u00a0g`}</p>
              <dl>
                <dt className="dot dot-calories">Energy</dt>
                <dd className="tone-calories">{format(detail.kcal)} kcal</dd>
                <dt className="dot dot-protein">Protein</dt>
                <dd className="tone-protein">{amount(detail.protein)} g</dd>
                <dt className="dot dot-carbs">Carbs</dt>
                <dd className="tone-carbs">{amount(detail.carbs)} g</dd>
                <dt className="dot dot-fat">Fat</dt>
                <dd className="tone-fat">{amount(detail.fat)} g</dd>
              </dl>
              <button
                className="pill orange-bg full"
                onClick={() => {
                  toggle(detail.id);
                  setDetail(null);
                }}
              >
                {inMeal.has(detail.id) ? "Remove from meal　−" : "Add to meal　+"}
              </button>
              <button className="pill dark full" onClick={() => setPlacingFood(detail)}>
                Add to planner　+
              </button>
            </section>
          )}
          <section className="meal-builder card" id="meal-creator">
            <p className="builder-label">MEAL BUILDER</p>
            <label className="meal-name">
              <span className="sr-only">Meal name</span>
              <input
                value={mealName}
                maxLength={MEAL_NAME_LIMIT}
                aria-invalid={!!nameError}
                placeholder="Name your meal"
                onChange={(e) => {
                  setMealName(e.target.value);
                  setJustSaved(false);
                }}
              />
              {nameError && (
                <small className="error" role="alert">
                  {nameError}
                </small>
              )}
            </label>
            {rows.length > 0 && (
              <ul className="meal-ingredients">
                {rows.map(({ food, foodId, grams }) => {
                  const title = displayName(food.name).title;
                  return (
                    <li key={foodId} className={`tint-${dominantTone(food)}`}>
                      <span className="meal-ingredient-name" title={food.name}>
                        {title}
                      </span>
                      <button
                        aria-label={`Decrease ${title} by ${MEAL_GRAMS_STEP} g`}
                        disabled={(Number(grams) || 0) <= MIN_MEAL_GRAMS}
                        onClick={() => stepGrams(foodId, -1)}
                      >
                        −
                      </button>
                      <span className="meal-grams" aria-label={`Grams of ${title}`}>
                        <NumberInput
                          value={grams}
                          min={MIN_MEAL_GRAMS}
                          max={MAX_MEAL_GRAMS}
                          onChange={(v) => setGrams(foodId, v)}
                        />
                        g
                      </span>
                      <button
                        aria-label={`Increase ${title} by ${MEAL_GRAMS_STEP} g`}
                        onClick={() => stepGrams(foodId, 1)}
                      >
                        +
                      </button>
                      <button aria-label={`Remove ${title}`} onClick={() => removeFromMeal(foodId)}>
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div
              className={`drop-zone ${dropActive ? "active" : ""}`}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes(FOOD_DRAG_TYPE)) return;
                event.preventDefault(); // allows the drop
                event.dataTransfer.dropEffect = "copy";
                setDropActive(true);
              }}
              onDragLeave={() => setDropActive(false)}
              onDrop={(event) => {
                const id = event.dataTransfer.getData(FOOD_DRAG_TYPE);
                setDropActive(false);
                if (!id) return;
                event.preventDefault();
                addToMeal(id);
              }}
            >
              Drag foods here, or press + on a card
            </div>
            {rows.length > 0 && (
              <div className="meal-totals">
                <b>{format(draftTotals.kcal)} kcal</b>
                <MacroBar food={draftTotals} />
                <span className="totals-macros">
                  <span className="tone-protein">P {format(draftTotals.protein)} g</span>
                  <span className="tone-carbs">C {format(draftTotals.carbs)} g</span>
                  <span className="tone-fat">F {format(draftTotals.fat)} g</span>
                </span>
              </div>
            )}
            <div className="builder-actions">
              <button className="pill orange-bg full" disabled={!draftValid} onClick={saveDraft}>
                {justSaved ? "Meal saved ✓" : editingMealId ? "Save changes" : "Save meal"}
              </button>
              <button
                className="pill secondary full"
                disabled={!draftValid}
                onClick={saveAndAddToPlanner}
              >
                Save and add to planner
              </button>
              {editingMealId && (
                <button className="pill secondary full" onClick={clearDraft}>
                  Cancel editing
                </button>
              )}
            </div>
          </section>
        </aside>
      </section>
      <section className="saved-section" id="my-meals">
        <h2>Saved with love</h2>
        <p>Your meals, ready for another day.</p>
        {meals.length === 0 ? (
          <div className="saved-empty">
            <p>No saved meals yet. Build one in the Food Explorer.</p>
            <button className="pill orange-bg" onClick={() => go("explorer")}>
              Open the Food Explorer →
            </button>
          </div>
        ) : (
          <div className="saved-grid">
            {meals.map((meal) => (
              <SavedMealCard
                key={meal.id}
                meal={meal}
                onAddToPlanner={() => setPlacingMealId(meal.id)}
                onEdit={() => startEdit(meal)}
                onRename={(name) => updateMeal(meal.id, { name })}
                onDuplicate={() => duplicateMeal(meal.id)}
                onDelete={() => setMealToDelete(meal.id)}
              />
            ))}
          </div>
        )}
      </section>
      {mealToDelete && (
        <ConfirmModal
          eyebrow="SAVED MEAL"
          title={`Delete '${meals.find((m) => m.id === mealToDelete)?.name ?? "this meal"}'?`}
          message="This can't be undone."
          confirmLabel="Delete"
          cancel={cancelDelete}
          confirm={() => {
            deleteMeal(mealToDelete);
            setMealToDelete(null);
          }}
        />
      )}
      {placingMealId &&
        (() => {
          const meal = meals.find((m) => m.id === placingMealId);
          if (!meal) return null;
          return (
            <MealPlacementDialog
              mealName={meal.name}
              initialDay={useViewStore.getState().viewedDay}
              cancel={() => setPlacingMealId(null)}
              confirm={(day, slot) => {
                // A meal in the planner is COPIED: its ingredients become ordinary planned items.
                // Editing or deleting the saved meal later therefore does not change plans already made.
                // One addItems call = one undo step.
                usePlanStore
                  .getState()
                  .addItems(day, slot, meal.ingredients, addedMealLabel(meal.name, day, slot));
                useViewStore.getState().setViewedDay(day); // the planner opens on that day
                setPlacingMealId(null);
                go("planner");
              }}
            />
          );
        })()}
      {placingFood && (
        <MealPlacementDialog
          mealName={placingFood.name}
          initialDay={useViewStore.getState().viewedDay}
          cancel={() => setPlacingFood(null)}
          confirm={(day, slot) => {
            usePlanStore
              .getState()
              .addItem(
                day,
                slot,
                placingFood.id,
                placingFood.servingGrams,
                addedLabel(placingFood.name, day, slot),
              );
            useViewStore.getState().setViewedDay(day);
            setPlacingFood(null);
            go("planner");
          }}
        />
      )}
      {placingNew && (
        <MealPlacementDialog
          mealName={placingNew.name}
          initialDay={useViewStore.getState().viewedDay} // the viewed day is preselected
          cancel={() => setPlacingNew(null)}
          confirm={(day, slot) => {
            // The meal is already saved; the planner gets a COPY of its ingredients (one undo step).
            usePlanStore
              .getState()
              .addItems(day, slot, placingNew.ingredients, addedMealLabel(placingNew.name, day, slot));
            useViewStore.getState().setViewedDay(day);
            setPlacingNew(null);
            go("planner");
          }}
        />
      )}
      {openGroup && (
        <VariantPicker
          group={openGroup}
          selected={selected}
          close={closeGroup}
          pick={(food) => {
            closeGroup();
            clickFood(food);
          }}
        />
      )}
    </>
  );
}
