import { useEffect, useState } from "react";
import type { Page, Meal } from "../types";
import { foods } from "../data/foods";
import { Header } from "../components/layout/Header";
import { Macro } from "../components/Macro";
import { PortionEditor } from "./PortionEditor";

export function Planner({ go }: { go: (p: Page) => void }) {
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
          {/* Disabled for now: real undo/redo comes with the store. */}
          <button disabled>↷ Redo</button>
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
          {["Breakfast", "Lunch", "Dinner"].map((type) => (
            <div className="calendar-grid meal-row" key={type}>
              <label>{type}</label>
              {days.map((day) => (
                <button className="place-content-center text-center" key={day}>
                  +
                </button>
              ))}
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
                    kcal: food.kcal,
                    image: food.image ?? "",
                  }),
                )
              }
              key={food.name}
            >
              {food.image && <img src={`/assets/${food.image}`} alt="" />}
              <b>{food.name}</b>
              <small>{`${food.kcal} kcal / 100 g`}</small>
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
