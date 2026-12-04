import { useEffect, useState } from "react";
import type { Page } from "../types";
import { foods } from "../data/foods";
import { Header } from "../components/layout/Header";

export function Explorer({ go }: { go: (p: Page) => void }) {
  const [filter, setFilter] = useState("All foods");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedFood, setSelectedFood] = useState<(typeof foods)[number] | null>(null);
  const [savedMeal, setSavedMeal] = useState(
    () => localStorage.getItem("mealora-fruit-oat-bowl") === "true",
  );
  useEffect(() => localStorage.setItem("mealora-fruit-oat-bowl", String(savedMeal)), [savedMeal]);
  const categories = ["All foods", "Fruits", "Vegetables", "Proteins", "Carbs", "Dairy", "Fats"];
  const shown = foods.filter(
    (food) =>
      (filter === "All foods" || food.category === filter) &&
      food.name.toLowerCase().includes(search.toLowerCase()),
  );
  const toggle = (name: string) =>
    setSelected((x) => (x.includes(name) ? x.filter((n) => n !== name) : [...x, name]));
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
            <h2>{savedMeal ? "Fruit & Oat Bowl" : "A meal, made by you."}</h2>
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
            <button
              className="pill dark full"
              disabled={!selected.length}
              onClick={() => setSavedMeal(true)}
            >
              {savedMeal ? "Meal saved ✓" : "Create Meal  →"}
            </button>
            <small>Selected ingredients will appear here.</small>
          </aside>
        )}
      </section>
      <section className="saved-section">
        <h2>Saved with love</h2>
        <p>Your meals, ready for another day.</p>
        <article>
          <img src={`/assets/${savedMeal ? "05f44.png" : "9be05.png"}`} alt="" />
          <div>
            <h3>{savedMeal ? "Fruit & Oat Bowl" : "Berry oat bowl"}</h3>
            <p>{savedMeal ? "510" : "430"} kcal · 12 g protein · 1 bowl</p>
          </div>
          <button onClick={() => go("planner")}>Add to planner →</button>
        </article>
      </section>
    </>
  );
}
