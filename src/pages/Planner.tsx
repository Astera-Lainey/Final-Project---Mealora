import { useEffect, useState, type CSSProperties, type DragEvent } from "react";
import type { Day, Page, Slot } from "../types";
import { foods } from "../data/foods";
import { Header } from "../components/layout/Header";
import { Macro } from "../components/Macro";
import { PortionEditor } from "./PortionEditor";
import { usePlanStore } from "../store/usePlanStore";
import { useMealsStore } from "../store/useMealsStore";
import { useSelectionStore } from "../store/useSelectionStore";
import { days, findFood, format, percent, slots, today, totals } from "../nutrition";
import { useTargets } from "../store/useTargets";

// What is being dragged: a food or saved meal from the tray, or an item already planned.
type Dragged = { kind: "food" | "meal" | "item"; id: string };

const startDrag = (dragged: Dragged) => (e: DragEvent) =>
  e.dataTransfer.setData("text/plain", JSON.stringify(dragged));

export function Planner({ go }: { go: (p: Page) => void }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<"foods" | "meals">("foods");
  const [editingId, setEditingId] = useState<string | null>(null);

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

  // Planned items have no date yet, so they belong to this week only.
  const thisWeek = weekOffset === 0;
  const planned = thisWeek ? items : [];
  const todayTotals = totals(items.filter((item) => item.day === today));
  const targets = useTargets();
  const left = targets ? targets.kcal - todayTotals.kcal : 0;
  const editing = items.find((item) => item.id === editingId);

  const drop = (day: Day, slot: Slot) => (e: DragEvent) => {
    e.preventDefault();
    if (!thisWeek) return;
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
      // Dropping an item where it already is would create an undo step that does nothing.
      if (item && (item.day !== day || item.slot !== slot)) moveItem(item.id, day, slot);
    }
  };

  const cell = (day: Day, slot: Slot) => {
    const here = planned.filter((item) => item.day === day && item.slot === slot);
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
              {here.length === 1 && slot !== "snack" && food.image && (
                <img src={`/assets/${food.image}`} alt="" />
              )}
              <b>{food.name}</b>
              <small>{`${item.grams} g · ${format(totals([item]).kcal)} kcal`}</small>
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
                {day.id.toUpperCase()} {day.date}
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
          <p className="eyebrow pale">MONDAY, NOV 16</p>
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
            {thisWeek
              ? "Drag ingredients or saved meals into your week. Ctrl/Cmd+click selects planned items."
              : "Only this week can be planned for now."}
          </p>
        </div>
        <div className="tray-actions">
          <button onClick={() => go("explorer")}>⌕ Search foods</button>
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
            foods.slice(0, 7).map((food) => (
              <button
                draggable
                onDragStart={startDrag({ kind: "food", id: food.id })}
                key={food.id}
              >
                {food.image && <img src={`/assets/${food.image}`} alt="" />}
                <b>{food.name}</b>
                <small>{`${food.kcal} kcal / 100 g`}</small>
              </button>
            ))}
          {tab === "meals" &&
            meals.map((meal) => {
              const image = findFood(meal.ingredients[0]?.foodId)?.image;
              return (
                <button
                  draggable
                  onDragStart={startDrag({ kind: "meal", id: meal.id })}
                  key={meal.id}
                >
                  {image && <img src={`/assets/${image}`} alt="" />}
                  <b>{meal.name}</b>
                  <small>{`${format(totals(meal.ingredients).kcal)} kcal`}</small>
                </button>
              );
            })}
        </div>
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
          duplicate={() => {
            addItem(editing.day, editing.slot, editing.foodId, editing.grams);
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
