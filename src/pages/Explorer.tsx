import { useState } from "react";
import type { Page } from "../types";
import { foods } from "../data/foods";
import { Header } from "../components/layout/Header";
import { useMealsStore } from "../store/useMealsStore";
import { findFood, format, totals } from "../nutrition";

export function Explorer({ go }: { go: (p: Page) => void }) {
  const [filter, setFilter] = useState("All foods");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedFood, setSelectedFood] = useState<(typeof foods)[number] | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const meals = useMealsStore((s) => s.meals);
  const saveMeal = useMealsStore((s) => s.saveMeal);
  const deleteMeal = useMealsStore((s) => s.deleteMeal);
  const categories = ["All foods", "Fruits", "Vegetables", "Proteins", "Carbs", "Dairy", "Fats"];
  const shown = foods.filter(
    (food) =>
      (filter === "All foods" || food.category === filter) &&
      food.name.toLowerCase().includes(search.toLowerCase()),
  );
  const toggle = (name: string) => {
    setJustSaved(false);
    setSelected((x) => (x.includes(name) ? x.filter((n) => n !== name) : [...x, name]));
  };
  // The new meal uses one serving of each selected food, and is named after them.
  const createMeal = () => {
    saveMeal(
      selected.join(" + "),
      foods
        .filter((food) => selected.includes(food.name))
        .map((food) => ({ foodId: food.id, grams: food.servingGrams })),
    );
    setSelected([]);
    setJustSaved(true);
  };
  return (
    <>
      <Header
        eyebrow="FOOD EXPLORER & MEAL CREATOR"
        title="Good food, endless possibilities."
        subtitle="Find your ingredients. Make something wonderful."
        onProfile={() => go("profile")}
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
              onClick={() => {
                setFilter("Fruits");
                setSelectedFood(null);
              }}
            >
              ♡ Favourites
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
          <div className="food-grid">
            {shown.map((food) => (
              <button
                className={selected.includes(food.name) ? "selected" : ""}
                onClick={() => {
                  if (food.name === "Apple" && selected.length === 0) {
                    setSelectedFood(food);
                  } else {
                    setSelectedFood(null);
                    toggle(food.name);
                  }
                }}
                key={food.name}
              >
                <div>
                  {food.image && <img src={`/assets/${food.image}`} alt={food.name} />}
                  <span>♡</span>
                </div>
                <h3>{food.name}</h3>
                <p>{`${food.kcal} kcal / 100 g`}</p>
              </button>
            ))}
          </div>
        </main>
        {selectedFood ? (
          <aside className="food-detail card">
            <p className="eyebrow pale">FOOD, A LITTLE CLOSER</p>
            {selectedFood.image && (
              <img src={`/assets/${selectedFood.image}`} alt={selectedFood.name} />
            )}
            <h2>{selectedFood.name}</h2>
            <p>Fresh, with skin · per 100 g</p>
            <dl>
              <dt>Energy</dt>
              <dd>52 kcal</dd>
              <dt>Protein</dt>
              <dd>0.3 g</dd>
              <dt>Carbs</dt>
              <dd>14 g</dd>
              <dt>Fat</dt>
              <dd>0.2 g</dd>
              <dt>Fibre</dt>
              <dd>2.4 g</dd>
            </dl>
            <button
              className="pill dark full"
              onClick={() => {
                toggle(selectedFood.name);
                setSelectedFood(null);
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
              {selected.slice(0, 3).map((name, i) => {
                const food = foods.find((f) => f.name === name)!;
                return food.image ? (
                  <img
                    style={{ marginLeft: i ? -20 : 0 }}
                    src={`/assets/${food.image}`}
                    alt={name}
                    key={name}
                  />
                ) : (
                  <span style={{ marginLeft: i ? -20 : 0 }} key={name}>
                    {name[0]}
                  </span>
                );
              })}
              {!selected.length && <span>+</span>}
            </div>
            <h3>{selected.length ? "That looks delicious." : "Start with a little inspiration"}</h3>
            <p>
              {selected.length
                ? selected.join(" · ")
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
          const image = findFood(meal.ingredients[0]?.foodId)?.image;
          const nutrition = totals(meal.ingredients);
          return (
            <article key={meal.id}>
              {image && <img src={`/assets/${image}`} alt="" />}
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
