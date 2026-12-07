import { useState } from "react";
import type { Page } from "../types";
import { Header } from "../components/layout/Header";
import { usePlanStore } from "../store/usePlanStore";
import {
  calcMacroShares,
  countMeals,
  days,
  findFood,
  foodLabel,
  format,
  goalStatusLabel,
  selectItemNutrition,
  selectDayNutrition,
  selectNutritionGoalStatus,
  selectSlotNutrition,
  selectWeekNutrition,
  selectScaledTargets,
  slots,
  today,
} from "../nutrition";
import { useTargets } from "../store/useTargets";
import type { Day, NutritionTotals, PlannedItem } from "../types";

const signed = (value: number) => `${value > 0 ? "+" : ""}${format(value)}`;

function NutritionSummary({
  title,
  nutrition,
  target,
}: {
  title: string;
  nutrition: NutritionTotals;
  target?: NutritionTotals;
}) {
  const shares = calcMacroShares(nutrition);
  const status = target ? selectNutritionGoalStatus(nutrition, target) : null;
  return (
    <article className="nutrition-summary card">
      <h2>{title}</h2>
      <b className="summary-kcal tone-calories" data-goal-status={status?.kcal}>
        {format(nutrition.kcal)} kcal
      </b>
      {status && (
        <small className={`goal-status ${status.kcal}`}>
          Calories {goalStatusLabel(status.kcal)}
        </small>
      )}
      <div className="summary-macros">
        {(
          [
            ["protein", "Protein"],
            ["carbs", "Carbs"],
            ["fat", "Fat"],
          ] as const
        ).map(([key, label]) => (
          <div className={`summary-macro ${key}`} key={key}>
            <span>{label}</span>
            <b>{format(nutrition[key])} g</b>
            <small>
              {Math.round(shares[key])}% of macro energy
              {status ? ` · ${goalStatusLabel(status[key])}` : ""}
            </small>
          </div>
        ))}
      </div>
    </article>
  );
}

function PlannedFoodRow({ item }: { item: PlannedItem }) {
  const food = findFood(item.foodId);
  if (!food) return null;
  const nutrition = selectItemNutrition(item);
  return (
    <li>
      <span className="planned-food-name">{foodLabel(food, item.grams)}</span>
      <span>{format(item.grams)} g</span>
      <span className="tone-calories">{format(nutrition.kcal)} kcal</span>
      <span className="planned-food-macros">
        P {format(nutrition.protein)} · C {format(nutrition.carbs)} · F {format(nutrition.fat)} g
      </span>
    </li>
  );
}

export function Statistics({ go }: { go: (p: Page) => void }) {
  const [period, setPeriod] = useState<"Weekly" | "Daily">("Weekly");
  const [metric, setMetric] = useState<"Calories" | "Macros">("Calories");
  const [selectedDay, setSelectedDay] = useState<Day>(today);
  const items = usePlanStore((s) => s.items);

  const daily = days.map((day) => selectDayNutrition(items, day.id));
  const week = selectWeekNutrition(items);
  const average = week.kcal / days.length;
  const targets = useTargets();
  const weeklyTargets = targets ? selectScaledTargets(targets, days.length) : null;
  const weeklyTarget = weeklyTargets?.kcal;
  const selectedItems = items.filter((item) => item.day === selectedDay);
  const selectedTotals = selectDayNutrition(items, selectedDay);
  const selectedDayName = days.find((day) => day.id === selectedDay)?.name ?? selectedDay;

  const selectedDayIsEmpty = selectedTotals.kcal === 0 && selectedItems.length === 0;

  const bars =
    period === "Weekly"
      ? days.map((day, i) => ({ label: day.id as string, ...daily[i] }))
      : [
          ...slots.map((slot) => ({
            label: slot.label,
            ...selectSlotNutrition(items, selectedDay, slot.id),
          })),
          { label: "Total", ...selectedTotals },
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

  const selectedShares = calcMacroShares(selectedTotals);
  const protein = Math.round(selectedShares.protein);
  const carbs = Math.round(selectedShares.carbs);
  const fat = Math.round(selectedShares.fat);
  const hasMacroEnergy =
    selectedShares.protein + selectedShares.carbs + selectedShares.fat > 0;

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
      <section className="day-selector" aria-label="Select a day to inspect">
        <h2>Inspect a day</h2>
        <div>
          {days.map((day, index) => (
            <button
              key={day.id}
              className={selectedDay === day.id ? "active" : ""}
              aria-pressed={selectedDay === day.id}
              onClick={() => setSelectedDay(day.id)}
            >
              <span>{day.name}</span>
              <small>{format(daily[index].kcal)} kcal</small>
            </button>
          ))}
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
      <section className="nutrition-summaries" aria-label="Weekly and daily nutrition totals">
        <NutritionSummary title="Weekly nutrition totals" nutrition={week} target={weeklyTargets ?? undefined} />
        <NutritionSummary
          title={`${selectedDayName} nutrition totals`}
          nutrition={selectedTotals}
          target={targets ?? undefined}
        />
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
          {period === "Daily" && selectedDayIsEmpty ? (
            <div className="empty-prompt">
              <p>Nothing planned for {selectedDayName} yet. Add foods to this day to see its chart.</p>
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
          {selectedDayIsEmpty ? (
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
                  hasMacroEnergy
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
              <small>Share of {selectedDayName}’s planned energy</small>
            </>
          )}
        </article>
      </section>
      <section className="day-breakdown card">
        <div className="section-heading">
          <h2>{selectedDayName}’s planned meals</h2>
          <span>
            {format(selectedTotals.kcal)} kcal · P {format(selectedTotals.protein)} g · C{" "}
            {format(selectedTotals.carbs)} g · F {format(selectedTotals.fat)} g
          </span>
        </div>
        <div className="day-slot-grid">
          {slots.map((slot) => {
            const slotItems = selectedItems.filter((item) => item.slot === slot.id);
            const slotNutrition = selectSlotNutrition(items, selectedDay, slot.id);
            return (
              <article className="day-slot" key={slot.id}>
                <header>
                  <h3>{slot.label}</h3>
                  <span className="tone-calories">{format(slotNutrition.kcal)} kcal</span>
                </header>
                <p>
                  P {format(slotNutrition.protein)} g · C {format(slotNutrition.carbs)} g · F{" "}
                  {format(slotNutrition.fat)} g
                </p>
                {slotItems.length > 0 ? (
                  <ul>
                    {slotItems.map((item) => (
                      <PlannedFoodRow item={item} key={item.id} />
                    ))}
                  </ul>
                ) : (
                  <small>No planned foods in this slot.</small>
                )}
              </article>
            );
          })}
        </div>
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
