import { useEffect, useMemo, useState } from "react";

type Page = "dashboard" | "planner" | "explorer" | "statistics" | "profile";
type Meal = { name: string; kcal: number; image: string; quantity?: number };
type Settings = {
  name: string;
  email: string;
  weight: number;
  height: number;
  age: number;
  gender: string;
  units: "Metric" | "Imperial";
  goal: string;
  activity: string;
  theme: "Light" | "Dark";
  reminders: boolean;
  summary: boolean;
  configured: boolean;
};

const A = "/assets/";
const defaultSettings: Settings = {
  name: "Olivia Martin",
  email: "olivia.martin@email.com",
  weight: 65,
  height: 170,
  age: 28,
  gender: "Woman",
  units: "Metric",
  goal: "Maintain weight",
  activity: "Moderately active",
  theme: "Light",
  reminders: true,
  summary: false,
  configured: false,
};

const foods = [
  { name: "Apple", category: "Fruits", detail: "52 kcal · 1 medium", image: "feb05.png" },
  { name: "Banana", category: "Fruits", detail: "89 kcal / 100 g", image: "49451.png" },
  { name: "Rolled oats", category: "Carbs", detail: "389 kcal / 100 g", image: "05f44.png" },
  { name: "Almonds", category: "Fats", detail: "579 kcal / 100 g", image: "49b2a.png" },
  { name: "Avocado", category: "Fruits", detail: "160 kcal / 100 g", image: "2b5f6.png" },
  { name: "Broccoli", category: "Vegetables", detail: "34 kcal / 100 g", image: "2a071.png" },
  { name: "Chicken breast", category: "Proteins", detail: "165 kcal / 100 g", image: "74fba.png" },
  { name: "Salmon", category: "Proteins", detail: "208 kcal / 100 g", image: "fe9fc.png" },
];

const meals: Meal[] = [
  { name: "Berry oat bowl", kcal: 430, image: "9be05.png" },
  { name: "Chicken & rice", kcal: 520, image: "74fba.png" },
  { name: "Salmon bowl", kcal: 700, image: "fe9fc.png" },
];

const nav: { id: Page; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "planner", label: "Weekly Planner" },
  { id: "explorer", label: "Food Explorer" },
  { id: "statistics", label: "Statistics" },
  { id: "profile", label: "Profile & Settings" },
];

const icons: Record<Page, { idle: string; active: string }> = {
  dashboard: { idle: "d2eec.svg", active: "eddab.svg" },
  planner: { idle: "41e94.svg", active: "fcc14.svg" },
  explorer: { idle: "13b13.svg", active: "f7d6e.svg" },
  statistics: { idle: "3eed6.svg", active: "37f77.svg" },
  profile: { idle: "d6dce.svg", active: "70e7d.svg" },
};

function useStoredSettings() {
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      return {
        ...defaultSettings,
        ...JSON.parse(localStorage.getItem("mealora-settings") || "{}"),
      };
    } catch {
      return defaultSettings;
    }
  });
  useEffect(() => localStorage.setItem("mealora-settings", JSON.stringify(settings)), [settings]);
  return [settings, setSettings] as const;
}

function Sidebar({
  page,
  onNavigate,
  name,
}: {
  page: Page;
  onNavigate: (p: Page) => void;
  name: string;
}) {
  return (
    <aside className="sidebar">
      <div>
        <div className="logo">mealora</div>
        <p className="tagline">A little better, every day.</p>
      </div>
      <nav aria-label="Primary navigation">
        {nav.map((item) => (
          <button
            className={`nav-item ${page === item.id ? "active" : ""}`}
            key={item.id}
            onClick={() => onNavigate(item.id)}
          >
            <img
              src={`${A}${page === item.id ? icons[item.id].active : icons[item.id].idle}`}
              alt=""
            />
            {item.label}
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <strong>
          Good things
          <br />
          take a little care.
        </strong>
        <span>
          Plan with intention.
          <br />
          Enjoy every bite.
        </span>
      </div>
      <button className="profile-chip" onClick={() => onNavigate("profile")}>
        <img src={`${A}00f04.png`} alt="" />
        <span>
          <strong>{name}</strong>
          <small>Your personal space</small>
        </span>
      </button>
    </aside>
  );
}

function Header({
  eyebrow,
  title,
  subtitle,
  onProfile,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  onProfile: () => void;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </div>
      <div className="header-actions">
        <button className="circle-button" aria-label="Notifications">
          ♧
        </button>
        <button className="avatar-button" onClick={onProfile} aria-label="Open profile">
          <img src={`${A}00f04.png`} alt="" />
        </button>
      </div>
    </header>
  );
}

function Progress({
  value,
  color = "green",
}: {
  value: number;
  color?: "green" | "orange" | "gold";
}) {
  return (
    <div className="progress">
      <i className={color} style={{ width: `${value}%` }} />
    </div>
  );
}

function Dashboard({
  settings,
  go,
  openSetup,
}: {
  settings: Settings;
  go: (p: Page) => void;
  openSetup: () => void;
}) {
  return (
    <>
      <Header
        eyebrow="YOUR DAILY DOSE OF GOOD"
        title={`Good morning, ${settings.configured ? "Olivia" : "Lainey"}`}
        subtitle="Let’s make room for a nourishing day."
        onProfile={() => go("profile")}
      />
      <section className="dashboard-grid">
        <article className="card goals-card">
          {settings.configured ? (
            <>
              <p className="eyebrow pale">YOUR GOALS</p>
              <h2>Your kind of balance.</h2>
              <p className="pale">
                {settings.goal} · {settings.activity}
              </p>
              <div className="goal-values">
                <Metric value="2,200" label="kcal / day" />
                <Metric value="150 g" label="protein" />
                <Metric value="220 g" label="carbs" />
                <Metric value="80 g" label="fat" />
              </div>
              <button className="pill light" onClick={openSetup}>
                Edit goals
              </button>
              <span className="balance-note">Weekly balance · 15,400 kcal</span>
            </>
          ) : (
            <div className="setup-prompt">
              <div>
                <p className="eyebrow orange">YOUR GOALS</p>
                <h2>
                  Feel good.
                  <br />
                  Start with you.
                </h2>
                <p>
                  A few details help us find your daily balance.
                  <br />
                  Set your nutrition goals, then make them delicious.
                </p>
                <button className="pill orange-bg" onClick={openSetup}>
                  Set Up&nbsp; →
                </button>
              </div>
              <img src={`${A}8cd15.png`} alt="Avocado toast" />
            </div>
          )}
        </article>
        <article className="card week-card">
          <h2>A week of little wins</h2>
          <p className="eyebrow muted">YOUR PLAN SO FAR</p>
          <div>
            <b>21</b>
            <span>meals planned</span>
          </div>
          <div className="week-bars">
            {[27, 35, 34, 38, 31, 30, 29].map((h, i) => (
              <i key={i} className={i === 0 ? "today" : ""} style={{ height: h }} />
            ))}
          </div>
          <div className="week-labels">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <small>A little intention goes a long way.</small>
        </article>
        <article className="card nutrition-card">
          <div className="section-heading">
            <h2>Today, in balance</h2>
            <span>MONDAY, NOV 16</span>
          </div>
          <div className="nutrition-inner">
            <div className="calorie-box">
              <b>1,650</b>
              <span>kcal planned today</span>
              <Progress value={75} />
            </div>
            <Macro name="Protein" value="120 g" note="of 150 g target" progress={80} />
            <Macro name="Carbs" value="180 g" note="of 220 g target" progress={82} color="orange" />
            <Macro name="Fat" value="50 g" note="of 80 g target" progress={62} color="gold" />
          </div>
        </article>
        <article className="card planner-cta">
          <h2>
            Make space for
            <br />
            something delicious.
          </h2>
          <p>Your whole week, one lovely place.</p>
          <button className="pill dark" onClick={() => go("planner")}>
            Open Weekly Planner&nbsp; →
          </button>
        </article>
        <div className="menu-section">
          <div className="section-heading">
            <h2>On the menu today</h2>
            <button onClick={() => go("planner")}>See your week →</button>
          </div>
          <div className="meal-cards">
            {meals.map((meal, i) => (
              <article className="meal-card" key={meal.name}>
                <img src={`${A}${meal.image}`} alt={meal.name} />
                <small>{["BREAKFAST", "LUNCH", "DINNER"][i]}</small>
                <h3>{meal.name}</h3>
                <p>
                  {meal.kcal} kcal · {i === 0 ? 12 : i === 1 ? 48 : 60} g protein
                </p>
              </article>
            ))}
          </div>
        </div>
        <article className="card discovery-card">
          <div>
            <h2>
              A fresh
              <br />
              kind of find.
            </h2>
            <p>
              Meet your next
              <br />
              favourite ingredient.
            </p>
            <button className="pill light" onClick={() => go("explorer")}>
              Explore foods →
            </button>
          </div>
          <img src={`${A}2b5f6.png`} alt="Fresh avocado" />
        </article>
      </section>
    </>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function Macro({
  name,
  value,
  note,
  progress,
  color,
}: {
  name: string;
  value: string;
  note: string;
  progress: number;
  color?: "orange" | "gold";
}) {
  return (
    <div className="macro">
      <span>{name}</span>
      <b>{value}</b>
      <small>{note}</small>
      <Progress value={progress} color={color || "green"} />
    </div>
  );
}

function Planner({ go }: { go: (p: Page) => void }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [snacks, setSnacks] = useState<Meal[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("mealora-planner-snacks") || "[]");
    } catch {
      return [];
    }
  });
  const [saved, setSaved] = useState(false);
  const [editingSnack, setEditingSnack] = useState<number | null>(null);
  const days = ["MON 16", "TUE 17", "WED 18", "THU 19", "FRI 20", "SAT 21", "SUN 22"];
  useEffect(() => localStorage.setItem("mealora-planner-snacks", JSON.stringify(snacks)), [snacks]);
  const addSnack = (meal: Meal) => setSnacks((current) => [...current, { ...meal, quantity: 1 }]);
  return (
    <>
      <Header
        eyebrow="YOUR WEEKLY PLANNER"
        title="A little planning. A lot of good."
        subtitle="Your week, thoughtfully put together."
        onProfile={() => go("profile")}
      />
      <section className="planner-toolbar">
        <h2>
          {weekOffset === 0
            ? "Nov 16 — 22, 2026"
            : weekOffset > 0
              ? "Nov 23 — 29, 2026"
              : "Nov 9 — 15, 2026"}
        </h2>
        <div>
          <button onClick={() => setWeekOffset((x) => x - 1)}>‹</button>
          <button onClick={() => setWeekOffset((x) => x + 1)}>›</button>
          <button onClick={() => setWeekOffset(0)}>Today</button>
        </div>
        <div>
          <button onClick={() => setSnacks([])}>↶ Undo</button>
          <button onClick={() => setSnacks([meals[0]])}>↷ Redo</button>
          <button
            className="save"
            onClick={() => {
              setSaved(true);
              setTimeout(() => setSaved(false), 2200);
            }}
          >
            Save Plan
          </button>
        </div>
      </section>
      <section className="planner-layout">
        <div className="calendar card">
          <div className="calendar-grid header-row">
            <span />
            <span className="active-day">{days[0]}</span>
            {days.slice(1).map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {["Breakfast", "Lunch", "Dinner"].map((type, row) => (
            <div className="calendar-grid meal-row" key={type}>
              <label>{type}</label>
              {days.map((day, col) => {
                const meal = meals[row];
                return (
                  <button key={day} onClick={() => row === 0 && addSnack(meal)}>
                    <img src={`${A}${meal.image}`} alt="" />
                    <b>{meal.name}</b>
                    <small>{meal.kcal + col * 50} kcal</small>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="calendar-grid snack-row">
            <label>Snacks</label>
            {days.map((day, i) => (
              <button
                key={day}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => addSnack(JSON.parse(e.dataTransfer.getData("meal")))}
                onClick={() => i === 0 && snacks.length > 0 && setEditingSnack(0)}
              >
                {i === 0 && snacks.length
                  ? snacks.map((s, snackIndex) => (
                      <span className="snack" key={`${s.name}-${snackIndex}`}>
                        {s.name}
                        {(s.quantity || 1) > 1 ? ` × ${s.quantity}` : ""}
                      </span>
                    ))
                  : "+"}
              </button>
            ))}
          </div>
        </div>
        <aside className="card day-summary">
          <p className="eyebrow pale">MONDAY, NOV 16</p>
          <h2>A nourishing day</h2>
          <div className="calorie-ring">
            <b>1,650</b>
            <span>of 2,200 kcal</span>
          </div>
          <Macro name="Protein" value="120 / 150 g" note="" progress={80} />
          <Macro name="Carbs" value="180 / 220 g" note="" progress={82} color="orange" />
          <Macro name="Fat" value="50 / 80 g" note="" progress={62} color="gold" />
          <div className="remaining">550 kcal left to nourish your day.</div>
        </aside>
      </section>
      <section className="food-tray card">
        <div className="tray-title">
          <h2>A little of what you love</h2>
          <p>Drag ingredients or saved meals into your week.</p>
        </div>
        <div className="tray-actions">
          <button onClick={() => go("explorer")}>⌕ Search foods</button>
          <button className="active">All foods</button>
          <button>Saved meals</button>
          <button onClick={() => go("explorer")}>View all foods →</button>
        </div>
        <div className="tray-list">
          {foods.slice(0, 7).map((food) => (
            <button
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData(
                  "meal",
                  JSON.stringify({
                    name: food.name,
                    kcal: Number(food.detail.split(" ")[0]),
                    image: food.image,
                  }),
                )
              }
              key={food.name}
            >
              <img src={`${A}${food.image}`} alt="" />
              <b>{food.name}</b>
              <small>{food.detail}</small>
            </button>
          ))}
        </div>
      </section>
      {saved && <div className="toast">Your plan is saved. A lovely week is taking shape.</div>}
      {editingSnack !== null && snacks[editingSnack] && (
        <PortionEditor
          meal={snacks[editingSnack]}
          close={() => setEditingSnack(null)}
          apply={(quantity) => {
            setSnacks((current) =>
              current.map((meal, index) => (index === editingSnack ? { ...meal, quantity } : meal)),
            );
            setEditingSnack(null);
          }}
          duplicate={() => {
            setSnacks((current) => [...current, { ...current[editingSnack] }]);
            setEditingSnack(null);
          }}
          remove={() => {
            setSnacks((current) => current.filter((_, index) => index !== editingSnack));
            setEditingSnack(null);
          }}
        />
      )}
    </>
  );
}

function PortionEditor({
  meal,
  close,
  apply,
  duplicate,
  remove,
}: {
  meal: Meal;
  close: () => void;
  apply: (quantity: number) => void;
  duplicate: () => void;
  remove: () => void;
}) {
  const [quantity, setQuantity] = useState(meal.quantity || 1);
  const kcal = meal.name === "Apple" ? 95 : meal.kcal;
  return (
    <div className="modal-backdrop portion-backdrop" role="dialog" aria-modal="true">
      <div className="portion-modal">
        <button className="portion-close" onClick={close} aria-label="Close">
          ×
        </button>
        <p className="eyebrow">MONDAY · SNACKS</p>
        <h2>A little more? A little less?</h2>
        <div className="portion-food">
          <img src={`${A}${meal.image}`} alt={meal.name} />
          <div>
            <h3>{meal.name}</h3>
            <p>
              {kcal * quantity} kcal · {182 * quantity} g
            </p>
          </div>
        </div>
        <p className="portion-label">Portions</p>
        <div className="portion-controls">
          <button onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
          <b>{quantity}</b>
          <button onClick={() => setQuantity((value) => Math.min(2, value + 1))}>+</button>
          <span>
            {quantity} medium apple{quantity > 1 ? "s" : ""}
          </span>
        </div>
        <div className="portion-nutrition">
          P {(0.5 * quantity).toFixed(1)} g　·　C {25 * quantity} g　·　F{" "}
          {(0.3 * quantity).toFixed(1)} g
        </div>
        <div className="portion-secondary">
          <button onClick={duplicate}>Duplicate</button>
          <button className="remove" onClick={remove}>
            Remove
          </button>
        </div>
        <button className="portion-apply" onClick={() => apply(quantity)}>
          Apply changes →
        </button>
      </div>
    </div>
  );
}

function Explorer({ go }: { go: (p: Page) => void }) {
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
                  <img src={`${A}${food.image}`} alt={food.name} />
                  <span>♡</span>
                </div>
                <h3>{food.name}</h3>
                <p>{food.detail}</p>
              </button>
            ))}
          </div>
        </main>
        {selectedFood ? (
          <aside className="food-detail card">
            <p className="eyebrow pale">FOOD, A LITTLE CLOSER</p>
            <img src={`${A}${selectedFood.image}`} alt={selectedFood.name} />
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
                return (
                  <img
                    style={{ marginLeft: i ? -20 : 0 }}
                    src={`${A}${food.image}`}
                    alt={name}
                    key={name}
                  />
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
          <img src={`${A}${savedMeal ? "05f44.png" : "9be05.png"}`} alt="" />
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

function Statistics({ go }: { go: (p: Page) => void }) {
  const [period, setPeriod] = useState<"Weekly" | "Daily">("Weekly");
  const [metric, setMetric] = useState<"Calories" | "Macros">("Calories");
  const values =
    period === "Weekly" ? [1650, 2100, 2050, 2200, 1850, 1800, 1750] : [320, 510, 760, 1410, 1650];
  return (
    <>
      <Header
        eyebrow="YOUR NUTRITION, IN FOCUS"
        title="Small steps. Real progress."
        subtitle="A clearer picture of how you nourish yourself."
        onProfile={() => go("profile")}
      />
      <section className="stats-toolbar">
        <h2>Nov 16 — 22, 2026</h2>
        <div>
          <button
            className={metric === "Calories" ? "active" : ""}
            onClick={() => setMetric("Calories")}
          >
            Calories
          </button>
          <button
            className={metric === "Macros" ? "active" : ""}
            onClick={() => setMetric("Macros")}
          >
            Macros
          </button>
        </div>
        <div>
          <button
            className={period === "Weekly" ? "active" : ""}
            onClick={() => setPeriod("Weekly")}
          >
            Weekly
          </button>
          <button className={period === "Daily" ? "active" : ""} onClick={() => setPeriod("Daily")}>
            Daily
          </button>
        </div>
      </section>
      <section className="stat-cards">
        <article>
          <b>13,400</b>
          <span>kcal planned this week</span>
          <small>of 15,400 kcal weekly target</small>
        </article>
        <article>
          <b>1,914</b>
          <span>average daily calories</span>
          <small>286 kcal below daily target</small>
        </article>
        <article className="dark">
          <b>87%</b>
          <span>of your weekly target</span>
          <small>A balanced week in the making</small>
        </article>
        <article className="gold">
          <b>21</b>
          <span>meals in your planner</span>
          <small>Every good choice adds up</small>
        </article>
      </section>
      <section className="charts">
        <article className="card bar-chart">
          <h2>{metric === "Calories" ? "Your week, in calories" : "Your macro rhythm"}</h2>
          <div className="chart-area">
            {values.map((v, i) => (
              <div key={i}>
                <span>{v}</span>
                <i
                  className={i === 0 ? "orange" : ""}
                  style={{ height: metric === "Calories" ? v / 12 : 70 + i * 8 }}
                />
                <small>
                  {period === "Weekly"
                    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]
                    : ["B", "L", "S", "D", "Total"][i]}
                </small>
              </div>
            ))}
          </div>
          <p>A little under target. Leave room for a nourishing snack.</p>
        </article>
        <article className="card donut-card">
          <h2>The bigger picture</h2>
          <div className="donut">
            <span>Balance</span>
          </div>
          <ul>
            <li>
              Protein <b>29%</b>
            </li>
            <li>
              Carbs <b>44%</b>
            </li>
            <li>
              Fat <b>27%</b>
            </li>
          </ul>
          <small>Share of Monday’s planned energy</small>
        </article>
      </section>
      <section className="story-table card">
        <div className="section-heading">
          <h2>Every day tells a story</h2>
          <span>Based on the meals in your weekly planner</span>
        </div>
        <div className="table-row labels">
          <b>DAILY TOTAL</b>
          {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN", "AVG / DAY"].map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <div className="table-row">
          <b>Calories</b>
          {[1650, 2100, 2050, 2200, 1850, 1800, 1750, 1914].map((x) => (
            <span key={x}>{x} kcal</span>
          ))}
        </div>
        <div className="table-row">
          <b>Difference</b>
          {[-550, -100, -150, 0, -350, -400, -450, -286].map((x) => (
            <span key={x}>{x} kcal</span>
          ))}
        </div>
      </section>
    </>
  );
}

function Profile({
  settings,
  setSettings,
  onSaved,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  const bmi = useMemo(
    () => (draft.weight / (draft.height / 100) ** 2).toFixed(1),
    [draft.weight, draft.height],
  );
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const save = () => {
    setSettings({ ...draft, configured: true });
    onSaved();
  };
  return (
    <>
      <Header
        eyebrow="PROFILE & SETTINGS"
        title="Made for you."
        subtitle="Your goals, your rhythm, your preferences."
        onProfile={() => {}}
      />
      <section className="profile-layout">
        <article className="card basics">
          <h2>The basics, beautifully you.</h2>
          <p>Keep your profile up to date for recommendations that fit.</p>
          <div className="fields two">
            <Field label="Full name">
              <input value={draft.name} onChange={(e) => update("name", e.target.value)} />
            </Field>
            <Field label="Email address">
              <input
                type="email"
                value={draft.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </Field>
          </div>
          <div className="fields four">
            <Field label="Weight">
              <input
                type="number"
                min="30"
                max="300"
                value={draft.weight}
                onChange={(e) => update("weight", Number(e.target.value))}
              />
            </Field>
            <Field label="Height">
              <input
                type="number"
                min="100"
                max="240"
                value={draft.height}
                onChange={(e) => update("height", Number(e.target.value))}
              />
            </Field>
            <Field label="Age">
              <input
                type="number"
                min="16"
                max="120"
                value={draft.age}
                onChange={(e) => update("age", Number(e.target.value))}
              />
            </Field>
            <Field label="Gender">
              <select value={draft.gender} onChange={(e) => update("gender", e.target.value)}>
                <option>Woman</option>
                <option>Man</option>
                <option>Non-binary</option>
              </select>
            </Field>
          </div>
          <div className="segmented">
            <span>Measurement units</span>
            {(["Metric", "Imperial"] as const).map((x) => (
              <button
                className={draft.units === x ? "active" : ""}
                onClick={() => update("units", x)}
                key={x}
              >
                {x}
              </button>
            ))}
          </div>
        </article>
        <article className="card balance-card">
          <h2>Your daily balance</h2>
          <div className="balance-table">
            <span />
            <small>DAILY</small>
            <small>WEEKLY</small>
            {[
              ["Calories", "2,200 kcal", "15,400 kcal"],
              ["Protein", "150 g", "1,050 g"],
              ["Carbs", "220 g", "1,540 g"],
              ["Fat", "80 g", "560 g"],
            ].flatMap((r) => r.map((x, i) => (i ? <span key={x}>{x}</span> : <b key={x}>{x}</b>)))}
          </div>
          <small>A starting point, not a strict rule.</small>
        </article>
        <article className="card rhythm">
          <h2>Your rhythm. Your goal.</h2>
          <div className="fields two">
            <Field label="Current goal">
              <select value={draft.goal} onChange={(e) => update("goal", e.target.value)}>
                <option>Lose weight</option>
                <option>Maintain weight</option>
                <option>Gain weight</option>
              </select>
            </Field>
            <Field label="Activity level">
              <select value={draft.activity} onChange={(e) => update("activity", e.target.value)}>
                {[
                  "Sedentary",
                  "Lightly active",
                  "Moderately active",
                  "Very active",
                  "Extremely active",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="bmi">
            <b>{bmi}</b>
            <span>
              <strong>BMI · Within the standard range</strong>
              <small>BMI is a guide, not a complete measure of health.</small>
            </span>
          </div>
        </article>
        <article className="card preferences">
          <h2>Make yourself at home.</h2>
          <SettingRow label="Appearance">
            <div className="mini-segment">
              {(["Light", "Dark"] as const).map((x) => (
                <button
                  className={draft.theme === x ? "active" : ""}
                  onClick={() => update("theme", x)}
                  key={x}
                >
                  {x}
                </button>
              ))}
            </div>
          </SettingRow>
          <SettingRow label="Meal planning reminders">
            <Toggle on={draft.reminders} setOn={(v) => update("reminders", v)} />
          </SettingRow>
          <SettingRow label="Weekly nutrition summary">
            <Toggle on={draft.summary} setOn={(v) => update("summary", v)} />
          </SettingRow>
        </article>
        <article className="card save-panel">
          <div>
            <h2>A plan that grows with you.</h2>
            <p>Recommendations are estimates and are not medical advice.</p>
          </div>
          <button className="pill orange-bg" onClick={save}>
            Save changes&nbsp; →
          </button>
        </article>
      </section>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="setting-row">
      <span>{label}</span>
      {children}
    </div>
  );
}
function Toggle({ on, setOn }: { on: boolean; setOn: (v: boolean) => void }) {
  return (
    <button
      aria-label={on ? "Turn off" : "Turn on"}
      className={`toggle ${on ? "on" : ""}`}
      onClick={() => setOn(!on)}
    >
      <i />
    </button>
  );
}

function SetupModal({
  settings,
  close,
  complete,
}: {
  settings: Settings;
  close: () => void;
  complete: (s: Settings) => void;
}) {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(settings);
  const [error, setError] = useState("");
  const bmi = draft.weight / (draft.height / 100) ** 2;
  const next = () => {
    if (step === 1 && (draft.weight < 30 || draft.height < 100 || draft.age < 16)) {
      setError("Please enter valid details to continue.");
      return;
    }
    setError("");
    setStep((x) => Math.min(5, x + 1));
  };
  const titles = [
    "Let’s start with you.",
    "A number, not your story.",
    "What feels right for you?",
    "Find your everyday rhythm.",
    "Your daily balance, found.",
  ];
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Goal setup">
      <div className="setup-modal">
        <div className="modal-top">
          <p className="eyebrow">A LITTLE ABOUT YOU</p>
          <button onClick={close}>×</button>
        </div>
        <div className="steps">
          {[1, 2, 3, 4, 5].map((x) => (
            <i className={x <= step ? "active" : ""} key={x} />
          ))}
        </div>
        <p className="eyebrow">STEP {step} OF 5</p>
        <h2>{titles[step - 1]}</h2>
        <div className="step-content">
          {step === 1 && (
            <>
              <div className="fields two">
                <Field label="Weight">
                  <input
                    type="number"
                    value={draft.weight}
                    onChange={(e) => setDraft({ ...draft, weight: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Height">
                  <input
                    type="number"
                    value={draft.height}
                    onChange={(e) => setDraft({ ...draft, height: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Age">
                  <input
                    type="number"
                    value={draft.age}
                    onChange={(e) => setDraft({ ...draft, age: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Gender">
                  <select
                    value={draft.gender}
                    onChange={(e) => setDraft({ ...draft, gender: e.target.value })}
                  >
                    <option>Woman</option>
                    <option>Man</option>
                    <option>Non-binary</option>
                  </select>
                </Field>
              </div>
              <p>These details help estimate your needs. You can edit them anytime.</p>
              {error && <p className="error">{error}</p>}
            </>
          )}
          {step === 2 && (
            <>
              <div className="bmi-result">
                <b>{bmi.toFixed(1)}</b>
                <div>
                  <strong>Within the standard range</strong>
                  <span>
                    {draft.weight} kg ÷ ({(draft.height / 100).toFixed(2)} m ×{" "}
                    {(draft.height / 100).toFixed(2)} m)
                  </span>
                </div>
              </div>
              <p>
                BMI is a general screening guide, not a diagnosis.
                <br />
                It does not reflect every aspect of your health or body composition.
              </p>
            </>
          )}
          {step === 3 && (
            <ChoiceList
              choices={["Lose weight", "Maintain weight", "Gain weight"]}
              selected={draft.goal}
              onSelect={(goal) => setDraft({ ...draft, goal })}
            />
          )}
          {step === 4 && (
            <ChoiceList
              choices={[
                "Sedentary",
                "Lightly active",
                "Moderately active",
                "Very active",
                "Extremely active",
              ]}
              selected={draft.activity}
              onSelect={(activity) => setDraft({ ...draft, activity })}
            />
          )}
          {step === 5 && (
            <div className="recommendations">
              <p>{draft.goal}</p>
              <div>
                <span />
                <small>DAILY</small>
                <small>WEEKLY</small>
                {[
                  ["Calories", "2,200 kcal", "15,400 kcal"],
                  ["Protein", "150 g", "1,050 g"],
                  ["Carbs", "220 g", "1,540 g"],
                  ["Fat", "80 g", "560 g"],
                ].flatMap((r) => r.map((x) => <span key={x}>{x}</span>))}
              </div>
              <small>Example recommendations · a starting point, not medical advice.</small>
            </div>
          )}
        </div>
        <div className="modal-actions">
          {step > 1 ? <button onClick={() => setStep((x) => x - 1)}>← Back</button> : <span />}
          <button
            className="next"
            onClick={step === 5 ? () => complete({ ...draft, configured: true }) : next}
          >
            {step === 5 ? "Make it mine  →" : "Continue  →"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ChoiceList({
  choices,
  selected,
  onSelect,
}: {
  choices: string[];
  selected: string;
  onSelect: (x: string) => void;
}) {
  return (
    <div className="choice-list">
      {choices.map((x) => (
        <button className={x === selected ? "selected" : ""} onClick={() => onSelect(x)} key={x}>
          <strong>{x}</strong>
          {choices.length === 3 && (
            <span>
              {x === "Lose weight"
                ? "A gentle deficit, with room to enjoy food."
                : x === "Maintain weight"
                  ? "Nourish your body and keep your balance."
                  : "A little extra energy to support your growth."}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [settings, setSettings] = useStoredSettings();
  const [setupOpen, setSetupOpen] = useState(false);
  const [toast, setToast] = useState("");
  const go = (p: Page) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 2400);
  };
  return (
    <div className={`app ${settings.theme === "Dark" ? "dark-theme" : ""}`}>
      <img className="app-bg" src={`${A}2c896.png`} alt="" />
      <Sidebar page={page} onNavigate={go} name={settings.name} />
      <main className="content">
        {page === "dashboard" && (
          <Dashboard settings={settings} go={go} openSetup={() => setSetupOpen(true)} />
        )}
        {page === "planner" && <Planner go={go} />}
        {page === "explorer" && <Explorer go={go} />}
        {page === "statistics" && <Statistics go={go} />}
        {page === "profile" && (
          <Profile
            settings={settings}
            setSettings={setSettings}
            onSaved={() => notify("Your changes have been saved.")}
          />
        )}
      </main>
      {setupOpen && (
        <SetupModal
          settings={settings}
          close={() => setSetupOpen(false)}
          complete={(value) => {
            setSettings(value);
            setSetupOpen(false);
            setPage("dashboard");
            notify("Your daily balance is ready.");
          }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
