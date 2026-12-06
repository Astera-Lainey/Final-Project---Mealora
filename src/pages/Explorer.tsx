import { useCallback, useState } from "react";
import { NumberInput } from "../components/NumberInput";
import { MacroBar } from "../components/MacroBar";
import { MealPlacementDialog } from "../components/MealPlacementDialog";
import { usePlanStore } from "../store/usePlanStore";
import { useViewStore } from "../store/useViewStore";
import { addedMealLabel } from "../planner/labels";
import type { Food, FoodCategory, Page } from "../types";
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
import { useFavouritesStore } from "../store/useFavouritesStore";
import { findFood, format, totals } from "../nutrition";

// The dataset has thousands of foods, so only the first cards are drawn.
const GRID_LIMIT = 60;

const categories: ("All foods" | FoodCategory)[] = [
  "All foods",
  "Fruits",
  "Vegetables",
  "Proteins",
  "Carbs",
  "Dairy",
  "Fats",
];

export function Explorer({ go }: { go: (p: Page) => void }) {
  const [filter, setFilter] = useState<"All foods" | FoodCategory>("All foods");
  const [search, setSearch] = useState("");
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  // The meal being built. Grams stay as text while typing, so a cleared box stays empty.
  type DraftIngredient = { foodId: string; grams: string };
  const [draft, setDraft] = useState<DraftIngredient[]>([]);
  const [mealName, setMealName] = useState("");
  const [editingMealId, setEditingMealId] = useState<string | null>(null); // null = a new meal
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [placingMealId, setPlacingMealId] = useState<string | null>(null); // "Add to planner"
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
  const favouriteIds = useFavouritesStore((s) => s.foodIds);
  const toggleFavourite = useFavouritesStore((s) => s.toggleFavourite);
  const category: FoodCategory | "all" =
    filter === "All foods" ? "all" : filter;
  const matching = searchFoods(search, category).filter(
    (food) => !favouritesOnly || favouriteIds.includes(food.id),
  );
  // Searching and favourites are about exact foods, so variants are only grouped when browsing.
  const grouping = GROUP_VARIANTS && !search.trim() && !favouritesOnly;
  const shown: FoodGroup[] = (
    grouping ? groupFoods(matching) : matching.map((food) => ({ key: food.id, foods: [food] }))
  ).slice(0, GRID_LIMIT);
  // The ingredients with their foods, and their live totals (grams that aren't a number count as 0).
  const rows = draft.flatMap((ingredient) => {
    const food = findFood(ingredient.foodId);
    return food ? [{ ...ingredient, food }] : [];
  });
  const draftTotals = totals(rows.map((r) => ({ foodId: r.foodId, grams: Number(r.grams) || 0 })));
  const draftValid = mealName.trim() !== "" && rows.length > 0 && rows.every((r) => Number(r.grams) > 0);
  // Adds a food to the meal (one serving to start with), or removes it if it already is in.
  const toggle = (id: string) => {
    setJustSaved(false);
    setDraft((list) =>
      list.some((i) => i.foodId === id)
        ? list.filter((i) => i.foodId !== id)
        : [...list, { foodId: id, grams: String(findFood(id)?.servingGrams ?? 100) }],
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
    if (draft.length === 0) {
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
  const startEdit = (meal: { id: string; name: string; ingredients: { foodId: string; grams: number }[] }) => {
    setDraft(meal.ingredients.map((i) => ({ foodId: i.foodId, grams: String(i.grams) })));
    setMealName(meal.name);
    setEditingMealId(meal.id);
    setDetail(null); // the creator shares its place with the food details
    setJustSaved(false);
    setTimeout(() => document.getElementById("meal-creator")?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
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
        eyebrow="FOOD EXPLORER & MEAL CREATOR"
        title="Good food, endless possibilities."
        subtitle="Find your ingredients. Make something wonderful."
      />
      <section className="explorer-layout">
        <main>
          <div className="search-row">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="⌕  Search ingredients, foods, favourites…"
            />
            <button
              aria-pressed={favouritesOnly}
              onClick={() => {
                setFavouritesOnly(!favouritesOnly);
                setDetail(null);
              }}
            >
              {favouritesOnly ? "♥" : "♡"} Favourites
            </button>
          </div>
          <h2>Discover something good</h2>
          <p className="section-copy">Click a food for details, or drag to select a few.</p>
          <div className="filters">
            {categories.map((c) => (
              <button className={filter === c ? "active" : ""} onClick={() => setFilter(c)} key={c}>
                {c}
              </button>
            ))}
          </div>
          {shown.length === 0 && (
            <p className="section-copy">
              {favouritesOnly && favouriteIds.length === 0
                ? "No favourites yet. Press ♡ on a food to add it."
                : "No foods to show yet."}
            </p>
          )}
          <div className="food-grid">
            {shown.map((group) => {
              const food = group.foods[0];
              if (group.foods.length > 1) {
                // Favourites belong to exact foods, so the hearts are inside the picker.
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
                  selected={selected.includes(food.id)}
                  favourite={favouriteIds.includes(food.id)}
                  onFavourite={() => toggleFavourite(food.id)}
                  onClick={() => clickFood(food)}
                />
              );
            })}
          </div>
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
                <p>Drag across the food cards to select ingredients, or click to take a closer look.</p>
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
                          <NumberInput value={grams} min={1} max={5000} onChange={(v) => setGrams(foodId, v)} />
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
              {draftValid ? "Ready to save." : "Name your meal and add at least one ingredient with its grams."}
            </small>
          </aside>
        )}
      </section>
      <section className="saved-section">
        <h2>Saved with love</h2>
        <p>Your meals, ready for another day.</p>
        {meals.length === 0 && <p className="mt-4">No saved meals yet.</p>}
        {meals.map((meal) => {
          const nutrition = totals(meal.ingredients);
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
                <p>
                  <span className="tone-calories">{format(nutrition.kcal)} kcal</span> ·{" "}
                  <span className="tone-protein">{format(nutrition.protein)} g protein</span>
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
      {placingMealId && (() => {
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
              usePlanStore.getState().addItems(day, slot, meal.ingredients, addedMealLabel(meal.name, day, slot));
              useViewStore.getState().setViewedDay(day); // the planner opens on that day
              setPlacingMealId(null);
              go("planner");
            }}
          />
        );
      })()}
      {openGroup && (
        <VariantPicker
          group={openGroup}
          selected={selected}
          favourites={favouriteIds}
          toggleFavourite={toggleFavourite}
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
