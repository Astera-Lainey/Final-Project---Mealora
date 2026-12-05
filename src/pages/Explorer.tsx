import { useState } from "react";
import type { Food, FoodCategory, Page } from "../types";
import { foods } from "../data/foods";
import { Header } from "../components/layout/Header";
import { CategoryIcon, MealIcon } from "../components/CategoryIcon";
import { useMealsStore } from "../store/useMealsStore";
import { useFavouritesStore } from "../store/useFavouritesStore";
import { findFood, format, totals } from "../nutrition";

// The dataset has thousands of foods, so only the first matches are drawn.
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
  const meals = useMealsStore((s) => s.meals);
  const saveMeal = useMealsStore((s) => s.saveMeal);
  const deleteMeal = useMealsStore((s) => s.deleteMeal);
  const favouriteIds = useFavouritesStore((s) => s.foodIds);
  const toggleFavourite = useFavouritesStore((s) => s.toggleFavourite);
  const shown = foods
    .filter(
      (food) =>
        (filter === "All foods" || food.category === filter) &&
        (!favouritesOnly || favouriteIds.includes(food.id)) &&
        food.name.toLowerCase().includes(search.toLowerCase()),
    )
    .slice(0, GRID_LIMIT);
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
            {shown.map((food) => {
              const favourite = favouriteIds.includes(food.id);
              return (
                // The heart sits beside the card button, because a button can't contain another.
                <div className="food-card" key={food.id}>
                  <button
                    className={`food-open ${selected.includes(food.id) ? "selected" : ""}`}
                    onClick={() => clickFood(food)}
                  >
                    <div>
                      <CategoryIcon category={food.category} />
                    </div>
                    <h3>{food.name}</h3>
                    <p>{`${food.kcal} kcal / 100 g`}</p>
                  </button>
                  <button
                    className="food-heart"
                    aria-label={`Favourite ${food.name}`}
                    aria-pressed={favourite}
                    onClick={() => toggleFavourite(food.id)}
                  >
                    {favourite ? "♥" : "♡"}
                  </button>
                </div>
              );
            })}
          </div>
        </main>
        {detail ? (
          <aside className="food-detail card">
            <p className="eyebrow pale">FOOD, A LITTLE CLOSER</p>
            <CategoryIcon category={detail.category} />
            <h2>{detail.name}</h2>
            <p>{`${detail.category} · per 100 g`}</p>
            <dl>
              <dt>Energy</dt>
              <dd>{format(detail.kcal)} kcal</dd>
              <dt>Protein</dt>
              <dd>{amount(detail.protein)} g</dd>
              <dt>Carbs</dt>
              <dd>{amount(detail.carbs)} g</dd>
              <dt>Fat</dt>
              <dd>{amount(detail.fat)} g</dd>
            </dl>
            <button
              className="pill dark full"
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
                  <CategoryIcon category={food.category} />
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
            <button className="pill dark full" disabled={!selected.length} onClick={createMeal}>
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
                <p>{`${format(nutrition.kcal)} kcal · ${format(nutrition.protein)} g protein`}</p>
              </div>
              <div className="ml-auto flex shrink-0 gap-2">
                <button
                  onClick={() => window.confirm(`Delete "${meal.name}"?`) && deleteMeal(meal.id)}
                >
                  Delete
                </button>
                <button onClick={() => go("planner")}>Add to planner →</button>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
