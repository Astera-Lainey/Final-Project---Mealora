import { useEffect, useState, type CSSProperties, type DragEvent } from "react";
import type { Day, Page, Slot } from "../types";
import { foods } from "../data/foods";
import { Header } from "../components/layout/Header";
import { Macro } from "../components/Macro";
import { CategoryIcon, MealIcon } from "../components/CategoryIcon";
import { PortionEditor } from "./PortionEditor";
import { usePlanStore } from "../store/usePlanStore";
import { useMealsStore } from "../store/useMealsStore";
import { useSelectionStore } from "../store/useSelectionStore";
import { days, findFood, foodLabel, format, percent, slots, today, totals } from "../nutrition";
import { useTargets } from "../store/useTargets";

// The dataset has thousands of foods, so only the first matches are drawn.
const TRAY_LIMIT = 30;

// What is being dragged: a food or saved meal from the tray, or an item already planned.
type Dragged = { kind: "food" | "meal" | "item"; id: string };

const startDrag = (dragged: Dragged) => (e: DragEvent) =>
  e.dataTransfer.setData("text/plain", JSON.stringify(dragged));

export function Planner({ go }: { go: (p: Page) => void }) {
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<"foods" | "meals">("foods");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState(""); // filters whichever tray tab is open

  // Each line picks one thing from a store; the page re-renders when that thing changes.
  const items = usePlanStore((s) => s.items);
  const canUndo = usePlanStore((s) => s.past.length > 0);
  const canRedo = usePlanStore((s) => s.future.length > 0);
  const { addItem, addItems, moveItem, removeItem, setPortion, undo, redo } =
    usePlanStore.getState(); // actions never change, so there is nothing to subscribe to
  const meals = useMealsStore((s) => s.meals);
  const selectedIds = useSelectionStore((s) => s.selectedIds);
  const { toggle, clear } = useSelectionStore.getState();

  // Escape clears the selection, and so does leaving the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clear();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clear();
    };
  }, [clear]);

  const todayTotals = totals(items.filter((item) => item.day === today));
  const targets = useTargets();
  const left = targets ? targets.kcal - todayTotals.kcal : 0;
  const editing = items.find((item) => item.id === editingId);
  const matches = ({ name }: { name: string }) =>
    name.toLowerCase().includes(search.trim().toLowerCase());
  const trayFoods = foods.filter(matches).slice(0, TRAY_LIMIT);
  const trayMeals = meals.filter(matches);

  const drop = (day: Day, slot: Slot) => (e: DragEvent) => {
    e.preventDefault();
    let dragged: Dragged;
    try {
      dragged = JSON.parse(e.dataTransfer.getData("text/plain"));
    } catch {
      return; // something else was dropped, such as text from another window
    }
    if (dragged.kind === "food") {
      const food = findFood(dragged.id);
      if (food) addItem(day, slot, food.id, food.servingGrams);
    } else if (dragged.kind === "meal") {
      const meal = meals.find((m) => m.id === dragged.id);
      if (meal) addItems(day, slot, meal.ingredients);
    } else if (dragged.kind === "item") {
      const item = items.find((i) => i.id === dragged.id);
      if (item) moveItem(item.id, day, slot);
    }
  };

  const cell = (day: Day, slot: Slot) => {
    // Items whose food is unknown are left out, so their cell still shows the "+".
    const here = items.filter(
      (item) => item.day === day && item.slot === slot && findFood(item.foodId),
    );
    return (
      <div
        className="cell"
        key={day}
        data-cell={`${day}-${slot}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={drop(day, slot)}
      >
        {here.length === 0 && <span className="empty">+</span>}
        {here.map((item) => {
          const food = findFood(item.foodId);
          if (!food) return null;
          return (
            <button
              className={`planned ${selectedIds.includes(item.id) ? "selected" : ""}`}
              aria-pressed={selectedIds.includes(item.id)}
              key={item.id}
              draggable
              onDragStart={startDrag({ kind: "item", id: item.id })}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  toggle(item.id);
                } else {
                  clear();
                  setEditingId(item.id);
                }
              }}
            >
              {here.length === 1 && slot !== "snack" && <CategoryIcon category={food.category} />}
              <b>{foodLabel(food, item.grams)}</b>
              {/* Two lines, because a day column is too narrow for both values side by side. */}
              <small>{item.grams} g</small>
              <small>{`${format(totals([item]).kcal)} kcal`}</small>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <Header
        eyebrow="YOUR WEEKLY PLANNER"
        title="A little planning. A lot of good."
        subtitle="Your week, thoughtfully put together."
      />
      <section className="planner-toolbar">
        <h2>Your week</h2>
        <div>
          <button
            disabled={!canUndo}
            onClick={() => {
              undo();
              clear();
            }}
          >
            ↶ Undo
          </button>
          <button
            disabled={!canRedo}
            onClick={() => {
              redo();
              clear();
            }}
          >
            ↷ Redo
          </button>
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
            {days.map((day) => (
              <span className={day.id === today ? "active-day" : ""} key={day.id}>
                {day.id.toUpperCase()}
              </span>
            ))}
          </div>
          {slots.map((slot) => (
            <div
              className={`calendar-grid ${slot.id === "snack" ? "snack-row" : "meal-row"}`}
              key={slot.id}
            >
              <label>{slot.label}</label>
              {days.map((day) => cell(day.id, slot.id))}
            </div>
          ))}
        </div>
        <aside className="card day-summary">
          <p className="eyebrow pale">{days.find((d) => d.id === today)?.name.toUpperCase()}</p>
          <h2>A nourishing day</h2>
          <div
            className="calorie-ring"
            style={{ "--filled": `${percent(todayTotals.kcal, targets?.kcal)}%` } as CSSProperties}
          >
            <b>{format(todayTotals.kcal)}</b>
            <span>{targets ? `of ${format(targets.kcal)} kcal` : "kcal planned"}</span>
          </div>
          {(
            [
              ["Protein", "protein", "green"],
              ["Carbs", "carbs", "orange"],
              ["Fat", "fat", "gold"],
            ] as const
          ).map(([label, key, color]) => (
            <Macro
              key={key}
              name={label}
              value={`${format(todayTotals[key])}${targets ? ` / ${targets[key]}` : ""} g`}
              note=""
              progress={percent(todayTotals[key], targets?.[key])}
              color={color === "green" ? undefined : color}
            />
          ))}
          <div className="remaining">
            {!targets
              ? "Complete your setup to see your daily target."
              : left >= 0
                ? `${format(left)} kcal left to nourish your day.`
                : `${format(-left)} kcal over your daily target.`}
          </div>
        </aside>
      </section>
      <section className="food-tray card">
        <div className="tray-title">
          <h2>A little of what you love</h2>
          <p>
            Drag ingredients or saved meals into your week. Ctrl/Cmd+click selects planned items.
          </p>
        </div>
        <div className="tray-actions">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "foods" ? "⌕ Search foods" : "⌕ Search saved meals"}
            aria-label={tab === "foods" ? "Search foods" : "Search saved meals"}
          />
          <button className={tab === "foods" ? "active" : ""} onClick={() => setTab("foods")}>
            All foods
          </button>
          <button className={tab === "meals" ? "active" : ""} onClick={() => setTab("meals")}>
            Saved meals
          </button>
          <button onClick={() => go("explorer")}>View all foods →</button>
        </div>
        <div className="tray-list">
          {tab === "foods" &&
            trayFoods.map((food) => (
              <button
                draggable
                onDragStart={startDrag({ kind: "food", id: food.id })}
                key={food.id}
              >
                <CategoryIcon category={food.category} />
                <b>{food.name}</b>
                <small>{food.kcal} kcal</small>
                <small>per 100 g</small>
              </button>
            ))}
          {tab === "meals" &&
            trayMeals.map((meal) => {
              return (
                <button
                  draggable
                  onDragStart={startDrag({ kind: "meal", id: meal.id })}
                  key={meal.id}
                >
                  <MealIcon />
                  <b>{meal.name}</b>
                  <small>{`${format(totals(meal.ingredients).kcal)} kcal`}</small>
                </button>
              );
            })}
        </div>
        {tab === "foods" && foods.length === 0 && <p className="remaining">No foods loaded yet.</p>}
        {(tab === "foods" ? foods : meals).length > 0 &&
          (tab === "foods" ? trayFoods : trayMeals).length === 0 && (
            <p className="remaining">Nothing matches your search.</p>
          )}
        {tab === "meals" && meals.length === 0 && (
          <p className="remaining">No saved meals yet. Create one in the Food Explorer.</p>
        )}
      </section>
      {saved && <div className="toast">Your plan is saved. A lovely week is taking shape.</div>}
      {editing && (
        <PortionEditor
          item={editing}
          close={() => setEditingId(null)}
          apply={(grams) => {
            if (grams !== editing.grams) setPortion(editing.id, grams);
            setEditingId(null);
          }}
          addOneMore={(servingGrams) => {
            addItem(editing.day, editing.slot, editing.foodId, servingGrams);
            setEditingId(null);
          }}
          remove={() => {
            removeItem(editing.id);
            setEditingId(null);
          }}
        />
      )}
    </>
  );
}
