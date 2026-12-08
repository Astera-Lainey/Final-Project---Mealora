import { useCallback, useEffect, useMemo, useState } from "react";
import { NumberInput } from "../components/NumberInput";
import { MacroBar } from "../components/MacroBar";
import { MealPlacementDialog } from "../components/MealPlacementDialog";
import { usePlanStore } from "../store/usePlanStore";
import { useViewStore } from "../store/useViewStore";
import { addedLabel, addedMealLabel } from "../planner/labels";
import { FOOD_CATEGORIES, type Food, type FoodCategory, type Page } from "../types";
import { searchFoods } from "../data/foods";
import { Header } from "../components/layout/Header";
import { FoodCard } from "../components/FoodCard";
import { FoodImage } from "../components/FoodImage";
import { MealIcon } from "../components/MealIcon";
import { VariantPicker } from "../components/VariantPicker";
import { ConfirmModal } from "../components/ConfirmModal";
import { GROUP_VARIANTS } from "../data/foodImages";
import { displayName, groupFoods, groupSubtitle, type FoodGroup } from "../foodDisplay";
import { useMealsStore } from "../store/useMealsStore";
import { findFood, format, selectMealNutrition, totals } from "../nutrition";

// The dataset has thousands of foods, so only the first cards are drawn.
const GRID_LIMIT = 60;
const NUTRIENTS = [
  { key: "kcal", label: "kcal" },
  { key: "protein", label: "Protein (g)" },
  { key: "carbs", label: "Carbs (g)" },
  { key: "fat", label: "Fat (g)" },
] as const;
type Nutrient = (typeof NUTRIENTS)[number]["key"];
type FoodRanges = Record<Nutrient, { min: string; max: string }>;
const EMPTY_RANGES: FoodRanges = {
  kcal: { min: "", max: "" },
  protein: { min: "", max: "" },
  carbs: { min: "", max: "" },
  fat: { min: "", max: "" },
};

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
  const [sortBy, setSortBy] = useState<"name" | Nutrient>("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [multiSelect, setMultiSelect] = useState(false);
  const [batchSelection, setBatchSelection] = useState<string[]>([]);
  const [batchNotice, setBatchNotice] = useState("");
  const [placingBatch, setPlacingBatch] = useState(false);
  const [visibleCount, setVisibleCount] = useState(GRID_LIMIT);
  // The meal being built. Grams stay as text while typing, so a cleared box stays empty.
  type DraftIngredient = { foodId: string; grams: string };
  const [draft, setDraft] = useState<DraftIngredient[]>([]);
  const [mealName, setMealName] = useState("");
  const [editingMealId, setEditingMealId] = useState<string | null>(null); // null = a new meal
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [placingMealId, setPlacingMealId] = useState<string | null>(null); // "Add to planner"
  const [placingFood, setPlacingFood] = useState<Food | null>(null);
  const selected = draft.map((ingredient) => ingredient.foodId); // food ids, in the order picked
  const [detail, setDetail] = useState<Food | null>(null);
  const [justSaved, setJustSaved] = useState(false);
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
  const category: FoodCategory | "all" = filter === "All foods" ? "all" : filter;
  const invalidRange = NUTRIENTS.some(({ key }) => {
    const min = ranges[key].min.trim();
    const max = ranges[key].max.trim();
    return min !== "" && max !== "" && Number(min) > Number(max);
  });
  const hasActiveRanges = NUTRIENTS.some(
    ({ key }) => ranges[key].min.trim() !== "" || ranges[key].max.trim() !== "",
  );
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
          sortBy === "name"
            ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
            : a[sortBy] - b[sortBy];
        return (sortDirection === "asc" ? order : -order) || a.id.localeCompare(b.id);
      });
  }, [category, invalidRange, ranges, search, sortBy, sortDirection]);
  useEffect(() => {
    setVisibleCount(GRID_LIMIT);
  }, [category, ranges, search, sortBy, sortDirection]);
  const batchIds = useMemo(() => new Set(batchSelection), [batchSelection]);
  const grouping =
    GROUP_VARIANTS &&
    !multiSelect &&
    !search.trim() &&
    !hasActiveRanges &&
    sortBy === "name" &&
    sortDirection === "asc";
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
  const draftValid =
    mealName.trim() !== "" && rows.length > 0 && rows.every((r) => Number(r.grams) > 0);
  // Adds a food to the meal (one serving to start with), or removes it if it already is in.
  const toggle = (id: string) => {
    setJustSaved(false);
    setDraft((list) =>
      list.some((i) => i.foodId === id)
        ? list.filter((i) => i.foodId !== id)
        : [...list, { foodId: id, grams: String(findFood(id)?.servingGrams ?? 100) }],
    );
  };
  const toggleBatch = (id: string) => {
    setBatchNotice("");
    setBatchSelection((ids) =>
      ids.includes(id) ? ids.filter((selectedId) => selectedId !== id) : [...ids, id],
    );
  };
  const addBatchToMeal = () => {
    const alreadyAdded = new Set(draft.map((ingredient) => ingredient.foodId));
    const additions = batchSelection
      .filter((id) => !alreadyAdded.has(id))
      .flatMap((foodId) => {
        const food = findFood(foodId);
        return food ? [{ foodId, grams: String(food.servingGrams) }] : [];
      });
    setDraft((current) => [...current, ...additions]);
    setBatchNotice(
      additions.length
        ? `Added ${additions.length} food${additions.length === 1 ? "" : "s"} to the meal builder; existing ingredients were kept.`
        : "All selected foods are already in the meal builder.",
    );
    setBatchSelection([]);
    setMultiSelect(false);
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
  const setGrams = (foodId: string, grams: string) =>
    setDraft((list) => list.map((i) => (i.foodId === foodId ? { ...i, grams } : i)));
  const clearDraft = () => {
    setDraft([]);
    setMealName("");
    setEditingMealId(null);
  };
  // With nothing selected, a click shows the food's details. After that, clicks select foods.
  const clickFood = (food: Food) => {
    if (multiSelect) {
      toggleBatch(food.id);
    } else if (draft.length === 0) {
      setDetail(detail?.id === food.id ? null : food); // a second click closes the details
    } else {
      setDetail(null);
      toggle(food.id);
    }
  };
  // Saves the meal being built: a new one, or the changes to the meal being edited.
  const saveDraft = () => {
    if (!draftValid) return;
    const ingredients = rows.map((r) => ({ foodId: r.foodId, grams: Number(r.grams) }));
    if (editingMealId) updateMeal(editingMealId, { name: mealName.trim(), ingredients });
    else saveMeal(mealName.trim(), ingredients);
    clearDraft();
    setJustSaved(true);
  };
  // "Edit": the creator opens again with the meal's name and ingredients.
  const startEdit = (meal: {
    id: string;
    name: string;
    ingredients: { foodId: string; grams: number }[];
  }) => {
    setDraft(meal.ingredients.map((i) => ({ foodId: i.foodId, grams: String(i.grams) })));
    setMealName(meal.name);
    setEditingMealId(meal.id);
    setDetail(null); // the creator shares its place with the food details
    setJustSaved(false);
    setTimeout(
      () =>
        document
          .getElementById("meal-creator")
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      0,
    );
  };
  const finishRename = () => {
    if (renamingId && renameText.trim()) updateMeal(renamingId, { name: renameText.trim() });
    setRenamingId(null);
  };
  // Values are per 100 g, shown with at most one decimal.
  const amount = (value: number) => Math.round(value * 10) / 10;
  return (
    <>
      <Header
        eyebrow={focus === "meals" ? "MY MEALS" : "FOOD EXPLORER & MEAL CREATOR"}
        title={
          focus === "meals"
            ? "Your meals, ready for another day."
            : "Good food, endless possibilities."
        }
        subtitle={
          focus === "meals"
            ? "Create, edit, and reuse your saved meals."
            : "Find your ingredients. Make something wonderful."
        }
      />
      <section className="explorer-layout">
        <main>
          <div className="search-row">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="⌕  Search ingredients and foods…"
            />
          </div>
          <h2>Discover something good</h2>
          <p className="section-copy">
            Click a food for details, or select multiple foods to add them together.
          </p>
          <div className="filters">
            {categories.map((c) => (
              <button
                className={filter === c ? "active" : ""}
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
          <section className="explorer-controls" aria-label="Food filters and sorting">
            <div className="nutrient-filters">
              <h3>Nutrition per 100 g</h3>
              {NUTRIENTS.map(({ key, label }) => (
                <div className="nutrient-range" key={key}>
                  <span>{label}</span>
                  <label>
                    <span className="sr-only">Minimum {label}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={ranges[key].min}
                      placeholder="Min"
                      onChange={(event) =>
                        setRanges((current) => ({
                          ...current,
                          [key]: { ...current[key], min: event.target.value },
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span className="sr-only">Maximum {label}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={ranges[key].max}
                      placeholder="Max"
                      onChange={(event) =>
                        setRanges((current) => ({
                          ...current,
                          [key]: { ...current[key], max: event.target.value },
                        }))
                      }
                    />
                  </label>
                </div>
              ))}
              {invalidRange && (
                <p className="filter-error" role="alert">
                  Each minimum must be less than or equal to its maximum.
                </p>
              )}
              {hasActiveRanges && (
                <button className="clear-filters" onClick={() => setRanges(EMPTY_RANGES)}>
                  Clear nutrient filters
                </button>
              )}
            </div>
            <div className="explorer-sort">
              <label>
                <span>Sort by</span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as "name" | Nutrient)}
                >
                  <option value="name">Name</option>
                  <option value="kcal">Calories (kcal)</option>
                  <option value="protein">Protein</option>
                  <option value="carbs">Carbs</option>
                  <option value="fat">Fat</option>
                </select>
              </label>
              <label>
                <span>Order</span>
                <select
                  value={sortDirection}
                  onChange={(event) => setSortDirection(event.target.value as "asc" | "desc")}
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>
            </div>
          </section>
          <section className="explorer-selection" aria-label="Select foods">
            <button
              className={multiSelect ? "active" : ""}
              aria-pressed={multiSelect}
              onClick={() => setMultiSelect((active) => !active)}
            >
              {multiSelect ? "Done selecting" : "Select multiple foods"}
            </button>
            {multiSelect && <span>Choose exact foods using the checkboxes.</span>}
            {batchSelection.length > 0 && (
              <>
                <b>{batchSelection.length} selected</b>
                <button onClick={() => setBatchSelection([])}>Clear selection</button>
                <button onClick={addBatchToMeal}>Add to meal builder</button>
                <button onClick={() => setPlacingBatch(true)}>Add to planner</button>
              </>
            )}
          </section>
          {batchNotice && (
            <p className="batch-notice" role="status">
              {batchNotice}
            </p>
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
                return (
                  <FoodCard
                    key={group.key}
                    food={food}
                    subtitle={groupSubtitle(group)}
                    fullName={group.foods.map((variant) => variant.name).join("\n")}
                    selected={group.foods.some((variant) => selected.includes(variant.id))}
                    aria-haspopup="dialog"
                    onClick={() => setOpenGroup(group)}
                  />
                );
              }
              return (
                <FoodCard
                  key={food.id}
                  food={food}
                  selected={selected.includes(food.id) || batchIds.has(food.id)}
                  batchSelected={batchIds.has(food.id)}
                  onBatchSelect={multiSelect ? () => toggleBatch(food.id) : undefined}
                  onClick={() => clickFood(food)}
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
        {detail ? (
          <aside className="food-detail card">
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
              Add to meal　+
            </button>
            <button className="pill dark full" onClick={() => setPlacingFood(detail)}>
              Add to planner　+
            </button>
          </aside>
        ) : (
          <aside className="creator card" id="meal-creator">
            <p className="eyebrow pale">YOUR CREATIVE CORNER</p>
            <h2>{editingMealId ? "Edit your meal." : "A meal, made by you."}</h2>
            <label className="meal-name">
              <span>Meal name (required)</span>
              <input
                value={mealName}
                maxLength={60}
                required
                aria-required="true"
                placeholder="e.g. Chicken and rice bowl"
                onChange={(e) => {
                  setMealName(e.target.value);
                  setJustSaved(false);
                }}
              />
            </label>
            {rows.length === 0 ? (
              <>
                <div className="ingredient-stack">
                  <span>+</span>
                </div>
                <h3>Start with a little inspiration</h3>
                <p>
                  Drag across the food cards to select ingredients, or click to take a closer look.
                </p>
              </>
            ) : (
              <>
                <ul className="meal-ingredients">
                  {rows.map(({ food, foodId, grams }) => {
                    const title = displayName(food.name).title;
                    return (
                      <li key={foodId}>
                        <FoodImage food={food} size={36} />
                        <span className="meal-ingredient-name" title={food.name}>
                          {title}
                        </span>
                        <span className="meal-grams" aria-label={`Grams of ${title}`}>
                          <NumberInput
                            value={grams}
                            min={1}
                            max={5000}
                            onChange={(v) => setGrams(foodId, v)}
                          />
                          g
                        </span>
                        <button aria-label={`Remove ${title}`} onClick={() => toggle(foodId)}>
                          ×
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="meal-totals">
                  <b className="tone-calories">{format(draftTotals.kcal)} kcal</b>
                  <span>
                    <span className="tone-protein">P {format(draftTotals.protein)} g</span> ·{" "}
                    <span className="tone-carbs">C {format(draftTotals.carbs)} g</span> ·{" "}
                    <span className="tone-fat">F {format(draftTotals.fat)} g</span>
                  </span>
                  <MacroBar food={draftTotals} />
                </div>
              </>
            )}
            <button className="pill orange-bg full" disabled={!draftValid} onClick={saveDraft}>
              {justSaved ? "Meal saved ✓" : editingMealId ? "Save changes  →" : "Create Meal  →"}
            </button>
            {editingMealId && (
              <button className="pill full cancel-edit" onClick={clearDraft}>
                Cancel editing
              </button>
            )}
            <small>
              {draftValid
                ? "Ready to save."
                : "Name your meal and add at least one ingredient with its grams."}
            </small>
          </aside>
        )}
      </section>
      <section className="saved-section" id="my-meals">
        <h2>Saved with love</h2>
        <p>Your meals, ready for another day.</p>
        {meals.length === 0 && <p className="mt-4">No saved meals yet.</p>}
        {meals.map((meal) => {
          const nutrition = selectMealNutrition(meal);
          return (
            <article key={meal.id}>
              <MealIcon />
              <div className="min-w-0">
                {renamingId === meal.id ? (
                  <input
                    className="rename-input"
                    value={renameText}
                    maxLength={60}
                    autoFocus
                    aria-label="Meal name"
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={finishRename}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") finishRename();
                      if (e.key === "Escape") setRenamingId(null); // keep the old name
                    }}
                  />
                ) : (
                  <h3>{meal.name}</h3>
                )}
                <p className="saved-meal-nutrition">
                  <span className="tone-calories">{format(nutrition.kcal)} kcal</span>
                  <span className="tone-protein">P {format(nutrition.protein)} g</span>
                  <span className="tone-carbs">C {format(nutrition.carbs)} g</span>
                  <span className="tone-fat">G {format(nutrition.fat)} g</span>
                </p>
              </div>
              <div className="meal-actions">
                <button
                  onClick={() => {
                    setRenamingId(meal.id);
                    setRenameText(meal.name);
                  }}
                >
                  Rename
                </button>
                <button onClick={() => startEdit(meal)}>Edit</button>
                <button onClick={() => duplicateMeal(meal.id)}>Duplicate</button>
                <button onClick={() => setMealToDelete(meal.id)}>Delete</button>
                <button onClick={() => setPlacingMealId(meal.id)}>Add to planner →</button>
              </div>
            </article>
          );
        })}
      </section>
      {mealToDelete && (
        <ConfirmModal
          eyebrow="SAVED MEAL"
          title="Delete this meal?"
          message={meals.find((m) => m.id === mealToDelete)?.name ?? ""}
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
      {placingBatch && batchSelection.length > 0 && (
        <MealPlacementDialog
          mealName={`${batchSelection.length} selected food${batchSelection.length === 1 ? "" : "s"}`}
          initialDay={useViewStore.getState().viewedDay}
          cancel={() => setPlacingBatch(false)}
          confirm={(day, slot) => {
            const ingredients = batchSelection.flatMap((foodId) => {
              const food = findFood(foodId);
              return food ? [{ foodId, grams: food.servingGrams }] : [];
            });
            if (ingredients.length > 0) {
              usePlanStore
                .getState()
                .addItems(
                  day,
                  slot,
                  ingredients,
                  `Added ${ingredients.length} selected food${ingredients.length === 1 ? "" : "s"} to ${day} ${slot}`,
                );
              useViewStore.getState().setViewedDay(day);
              setBatchSelection([]);
              setMultiSelect(false);
              go("planner");
            }
            setPlacingBatch(false);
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
