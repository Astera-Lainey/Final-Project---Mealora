import { useCallback, useState } from "react";
import type { Food, FoodCategory, Page } from "../types";
import { foods } from "../data/foods";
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
  const [filter, setFilter] = useState("All foods");
  const [search, setSearch] = useState("");
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]); // food ids, in the order picked
  const [detail, setDetail] = useState<Food | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [openGroup, setOpenGroup] = useState<FoodGroup | null>(null); // its variants are shown
  const closeGroup = useCallback(() => setOpenGroup(null), []);
  const [mealToDelete, setMealToDelete] = useState<string | null>(null); // id awaiting confirmation
  const cancelDelete = useCallback(() => setMealToDelete(null), []);
  const meals = useMealsStore((s) => s.meals);
  const saveMeal = useMealsStore((s) => s.saveMeal);
  const deleteMeal = useMealsStore((s) => s.deleteMeal);
  const favouriteIds = useFavouritesStore((s) => s.foodIds);
  const toggleFavourite = useFavouritesStore((s) => s.toggleFavourite);
  const matching = foods.filter(
    (food) =>
      (filter === "All foods" || food.category === filter) &&
      (!favouritesOnly || favouriteIds.includes(food.id)) &&
      food.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  // Searching and favourites are about exact foods, so variants are only grouped when browsing.
  const grouping = GROUP_VARIANTS && !search.trim() && !favouritesOnly;
  const shown: FoodGroup[] = (
    grouping ? groupFoods(matching) : matching.map((food) => ({ key: food.id, foods: [food] }))
  ).slice(0, GRID_LIMIT);
  const selectedFoods = selected.map(findFood).filter((food) => food !== undefined);
  const toggle = (id: string) => {
    setJustSaved(false);
    setSelected((x) => (x.includes(id) ? x.filter((other) => other !== id) : [...x, id]));
  };
  // With nothing selected, a click shows the food's details. After that, clicks select foods.
  const clickFood = (food: Food) => {
    if (selected.length === 0) {
      setDetail(detail?.id === food.id ? null : food); // a second click closes the details
    } else {
      setDetail(null);
      toggle(food.id);
    }
  };
  // The new meal uses one serving of each selected food, and is named after them.
  const createMeal = () => {
    saveMeal(
      selectedFoods.map((food) => food.name).join(" + "),
      selectedFoods.map((food) => ({ foodId: food.id, grams: food.servingGrams })),
    );
    setSelected([]);
    setJustSaved(true);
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
          <aside className="creator card">
            <p className="eyebrow pale">YOUR CREATIVE CORNER</p>
            <h2>A meal, made by you.</h2>
            <p>
              {selected.length
                ? `${selected.length} lovely ingredient${selected.length > 1 ? "s" : ""}, ready to become a meal.`
                : "A handful of ingredients. Something entirely your own."}
            </p>
            <div className="ingredient-stack">
              {selectedFoods.slice(0, 3).map((food, i) => (
                <span style={{ marginLeft: i ? -20 : 0 }} key={food.id}>
                  <FoodImage food={food} size={64} />
                </span>
              ))}
              {!selected.length && <span>+</span>}
            </div>
            <h3>{selected.length ? "That looks delicious." : "Start with a little inspiration"}</h3>
            <p>
              {selected.length
                ? selectedFoods.map((food) => food.name).join(" · ")
                : "Drag across the food cards to select ingredients, or click to take a closer look."}
            </p>
            <button
              className="pill orange-bg full"
              disabled={!selected.length}
              onClick={createMeal}
            >
              {justSaved ? "Meal saved ✓" : "Create Meal  →"}
            </button>
            <small>Selected ingredients will appear here.</small>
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
                <h3>{meal.name}</h3>
                <p>
                  <span className="tone-calories">{format(nutrition.kcal)} kcal</span> ·{" "}
                  <span className="tone-protein">{format(nutrition.protein)} g protein</span>
                </p>
              </div>
              <div className="ml-auto flex shrink-0 gap-2">
                <button onClick={() => setMealToDelete(meal.id)}>Delete</button>
                <button onClick={() => go("planner")}>Add to planner →</button>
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
