import { useState } from "react";
import type { Page } from "../types";
import { Header } from "../components/layout/Header";
import { usePlanStore } from "../store/usePlanStore";
import {
  countMeals,
  days,
  format,
  selectDayNutrition,
  selectSlotNutrition,
  selectWeekNutrition,
  slots,
  today,
} from "../nutrition";
import { useTargets } from "../store/useTargets";

const signed = (value: number) => `${value > 0 ? "+" : ""}${format(value)}`;

export function Statistics({ go }: { go: (p: Page) => void }) {
  const [period, setPeriod] = useState<"Weekly" | "Daily">("Weekly");
  const [metric, setMetric] = useState<"Calories" | "Macros">("Calories");
  const items = usePlanStore((s) => s.items);

  const daily = days.map((day) => selectDayNutrition(items, day.id));
  const week = selectWeekNutrition(items);
  const average = week.kcal / days.length;
  const targets = useTargets();
  const weeklyTarget = targets && targets.kcal * days.length;
  const todayItems = items.filter((item) => item.day === today);
  const todayTotals = selectDayNutrition(items, today);

  const todayIsEmpty = todayTotals.kcal === 0 && todayItems.length === 0;

  const bars =
    period === "Weekly"
      ? days.map((day, i) => ({ label: day.id as string, ...daily[i] }))
      : [
          ...slots.map((slot) => ({
            label: slot.label,
            ...selectSlotNutrition(items, today, slot.id),
          })),
          { label: "Total", ...todayTotals },
        ];
  const values = bars.map((bar) =>
    Math.round(metric === "Calories" ? bar.kcal : bar.protein + bar.carbs + bar.fat),
  );
  const target = !targets
    ? 0
    : metric === "Calories"
      ? targets.kcal
      : targets.protein + targets.carbs + targets.fat;
  const tallest = Math.max(1, target, ...values); // at least 1, to avoid dividing by zero

  // Share of energy: protein and carbs give 4 kcal per gram, fat gives 9.
  const energy = [todayTotals.protein * 4, todayTotals.carbs * 4, todayTotals.fat * 9];
  const energySum = energy[0] + energy[1] + energy[2];
  const [protein, carbs, fat] = energy.map((e) =>
    energySum ? Math.round((e / energySum) * 100) : 0,
  );

  return (
    <>
      <Header
        eyebrow="YOUR NUTRITION, IN FOCUS"
        title="Small steps. Real progress."
        subtitle="A clearer picture of how you nourish yourself."
      />
      <section className="stats-toolbar">
        <h2>Your week</h2>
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
          <b>{format(week.kcal)}</b>
          <span>kcal planned this week</span>
          <small>
            {weeklyTarget
              ? `of ${format(weeklyTarget)} kcal weekly target`
              : "no weekly target yet"}
          </small>
        </article>
        <article>
          <b>{format(average)}</b>
          <span>average daily calories</span>
          <small>
            {targets
              ? `${format(Math.abs(targets.kcal - average))} kcal ${average <= targets.kcal ? "below" : "above"} daily target`
              : "no daily target yet"}
          </small>
        </article>
        <article className="dark">
          <b>{weeklyTarget ? `${Math.round((week.kcal / weeklyTarget) * 100)}%` : "—"}</b>
          <span>of your weekly target</span>
          <small>
            {!targets
              ? "Complete your setup to compare"
              : items.length
                ? "Your week is taking shape"
                : "Plan a meal to begin"}
          </small>
        </article>
        <article className="gold">
          <b>{countMeals(items)}</b>
          <span>meals in your planner</span>
          <small>Every good choice adds up</small>
        </article>
      </section>
      <section className="charts">
        <article className="card bar-chart">
          <h2>
            {metric === "Macros"
              ? "Your macro rhythm"
              : period === "Weekly"
                ? "Your week, in calories"
                : "Your day, in calories"}
          </h2>
          {period === "Daily" && todayIsEmpty ? (
            <div className="empty-prompt">
              <p>Nothing on the menu yet. Today’s chart will grow with your first meal.</p>
            </div>
          ) : (
            <>
              <div className="chart-area">
                {values.map((value, i) => (
                  <div key={bars[i].label}>
                    <span className={metric === "Calories" ? "tone-calories" : ""}>
                      {metric === "Calories" ? format(value) : `${format(value)} g`}
                    </span>
                    {metric === "Calories" ? (
                      <i style={{ height: (value / tallest) * 180 }} />
                    ) : (
                      <div className="stack">
                        {(["fat", "carbs", "protein"] as const).map((macro) => (
                          <i
                            className={macro}
                            style={{ height: (bars[i][macro] / tallest) * 180 }}
                            key={macro}
                          />
                        ))}
                      </div>
                    )}
                    <small>{bars[i].label}</small>
                  </div>
                ))}
              </div>
              <p>
                {metric === "Macros" ? (
                  <>
                    <span className="dot dot-protein tone-protein">Protein</span>{" "}
                    <span className="dot dot-carbs tone-carbs ml-3">Carbs</span>{" "}
                    <span className="dot dot-fat tone-fat ml-3">Fat</span>
                    <span className="ml-3">in grams</span>
                  </>
                ) : (
                  "Based on the meals in your weekly planner."
                )}
              </p>
            </>
          )}
        </article>
        <article className="card donut-card">
          <h2>The bigger picture</h2>
          {todayIsEmpty ? (
            <div className="empty-prompt">
              <p>Nothing on the menu yet.</p>
              <button className="pill orange-bg" onClick={() => go("planner")}>
                Add your first meal →
              </button>
            </div>
          ) : (
            <>
              <div
                className="donut"
                style={
                  energySum
                    ? {
                        background: `conic-gradient(var(--color-carbs) 0 ${carbs}%, var(--color-fat) ${carbs}% ${carbs + fat}%, var(--color-protein) ${carbs + fat}%)`,
                      }
                    : undefined
                }
              >
                <span>Balance</span>
              </div>
              <ul>
                <li className="dot dot-protein">
                  Protein <b className="tone-protein">{protein}%</b>
                </li>
                <li className="dot dot-carbs">
                  Carbs <b className="tone-carbs">{carbs}%</b>
                </li>
                <li className="dot dot-fat">
                  Fat <b className="tone-fat">{fat}%</b>
                </li>
              </ul>
              <small>Share of {days.find((day) => day.id === today)?.name}’s planned energy</small>
            </>
          )}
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
          {[...daily.map((d) => d.kcal), average].map((x, i) => (
            <span className="tone-calories" key={i}>
              {format(x)} kcal
            </span>
          ))}
        </div>
        <div className="table-row">
          <b>Difference</b>
          {[...daily.map((d) => d.kcal), average].map((x, i) => (
            <span key={i}>{targets ? `${signed(Math.round(x) - targets.kcal)} kcal` : "—"}</span>
          ))}
        </div>
      </section>
    </>
  );
}
