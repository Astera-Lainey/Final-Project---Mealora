import { useState } from "react";
import type { Page } from "../types";
import { Progress, type Tone } from "../components/Progress";
import { usePlanStore } from "../store/usePlanStore";
import { useViewStore } from "../store/useViewStore";
import { useTargets } from "../store/useTargets";
import {
  calcMacroShares,
  countMeals,
  days,
  format,
  percent,
  selectDayNutrition,
  selectScaledTargets,
  selectSlotNutrition,
  selectWeekNutrition,
  slots,
} from "../nutrition";

type Period = "Week" | "Day";
const MACROS: { key: "protein" | "carbs" | "fat"; label: string; tone: Tone }[] = [
  { key: "protein", label: "Protein", tone: "protein" },
  { key: "carbs", label: "Carbs", tone: "carbs" },
  { key: "fat", label: "Fat", tone: "fat" },
];
const BAR_HEIGHT = 240; // the tallest bar, in px

// Whole percentages that add up to exactly 100 (the largest remainders get the leftover points),
// so the donut and its legend never show 99% or 101%.
function wholePercents(shares: { protein: number; carbs: number; fat: number }) {
  const keys = ["protein", "carbs", "fat"] as const;
  const total = keys.reduce((sum, key) => sum + shares[key], 0);
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 };
  const exact = keys.map((key) => (shares[key] / total) * 100);
  const result = exact.map(Math.floor);
  let left = 100 - result.reduce((sum, n) => sum + n, 0);
  exact
    .map((value, i) => ({ i, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ i }) => {
      if (left > 0) {
        result[i] += 1;
        left -= 1;
      }
    });
  return { protein: result[0], carbs: result[1], fat: result[2] };
}

function EmptyState({ go }: { go: (p: Page) => void }) {
  return (
    <div className="card stats-empty">
      <p>Nothing planned yet. Add meals in the Weekly Planner.</p>
      <button className="pill orange-bg" onClick={() => go("planner")}>
        Open the Weekly Planner →
      </button>
    </div>
  );
}

export function Statistics({ go }: { go: (p: Page) => void }) {
  const [period, setPeriod] = useState<Period>("Week");
  // The inspected day is the planner's viewed day, so both pages always show the same one.
  const selectedDay = useViewStore((s) => s.viewedDay);
  const setSelectedDay = useViewStore.getState().setViewedDay;
  const items = usePlanStore((s) => s.items);
  const targets = useTargets();

  const daily = days.map((day) => selectDayNutrition(items, day.id));
  const week = selectWeekNutrition(items);
  // The average counts only days that have food, so empty days don't drag it down.
  const plannedDays = daily.filter((d) => d.kcal > 0).length;
  const average = plannedDays ? week.kcal / plannedDays : 0;
  const weeklyTargets = targets ? selectScaledTargets(targets, days.length) : null;
  const weeklyTarget = weeklyTargets?.kcal;

  const selectedTotals = selectDayNutrition(items, selectedDay);
  const selectedDayName = days.find((day) => day.id === selectedDay)?.name ?? selectedDay;
  const dayIsEmpty = !items.some((item) => item.day === selectedDay);

  // ---- Week ----
  const values = daily.map((d) => Math.round(d.kcal));
  const target = targets?.kcal ?? 0;
  const tallest = Math.max(1, target, ...values); // at least 1, to avoid dividing by zero
  const weekShares = wholePercents(calcMacroShares(week));
  const hasWeekEnergy = weekShares.protein + weekShares.carbs + weekShares.fat > 0;

  // ---- Day ----
  const left = targets ? targets.kcal - selectedTotals.kcal : 0;
  const slotNutrition = slots.map((slot) => ({
    slot,
    nutrition: selectSlotNutrition(items, selectedDay, slot.id),
  }));
  const biggestSlot = Math.max(1, ...slotNutrition.map(({ nutrition }) => nutrition.kcal));

  return (
    <>
      <header className="page-header stats-header">
        <h1>Statistics</h1>
        <div className="period-switch" role="group" aria-label="Period">
          {(["Week", "Day"] as const).map((option) => (
            <button
              key={option}
              aria-pressed={period === option}
              onClick={() => setPeriod(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </header>

      {period === "Week" ? (
        items.length === 0 ? (
          <EmptyState go={go} />
        ) : (
          <div className="stats-stack">
            <section className="stat-tiles" aria-label="This week in numbers">
              <article className="card stat-card">
                <h2>Planned this week</h2>
                <b className="stat-number">{format(week.kcal)} kcal</b>
                {weeklyTarget ? (
                  <>
                    <small>{`of ${format(weeklyTarget)} kcal · ${Math.round((week.kcal / weeklyTarget) * 100)}%`}</small>
                    <Progress value={percent(week.kcal, weeklyTarget)} />
                  </>
                ) : (
                  <small>No weekly target yet</small>
                )}
              </article>
              <article className="card stat-card">
                <h2>Daily average</h2>
                <b className="stat-number">{format(average)} kcal</b>
                <small>{`on ${plannedDays} of ${days.length} planned days`}</small>
              </article>
              <article className="card stat-card">
                <h2>Meals planned</h2>
                <b className="stat-number">{countMeals(items)}</b>
                <small>Every good choice adds up</small>
              </article>
            </section>

            <section className="card stat-card" aria-label="Calories by day">
              <h2>Calories by day</h2>
              <div className="week-chart">
                {target > 0 && (
                  <div
                    className="target-line"
                    style={{ bottom: `calc(var(--chart-base) + ${(target / tallest) * BAR_HEIGHT}px)` }}
                  >
                    <span>{`Target ${format(target)}`}</span>
                  </div>
                )}
                {days.map((day, i) => (
                  <div className="week-col" key={day.id}>
                    <span className="week-value">{values[i] > 0 ? format(values[i]) : "—"}</span>
                    {values[i] > 0 ? (
                      <i className="week-bar" style={{ height: (values[i] / tallest) * BAR_HEIGHT }} />
                    ) : (
                      <i className="week-bar empty" />
                    )}
                    <small className="week-axis">{day.id}</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="card stat-card" aria-label="Average macro split">
              <h2>Average macro split</h2>
              <div className="split-layout">
                <div className="split-donut">
                  <div
                    className="donut"
                    style={
                      hasWeekEnergy
                        ? {
                            background: `conic-gradient(var(--color-carbs) 0 ${weekShares.carbs}%, var(--color-fat) ${weekShares.carbs}% ${weekShares.carbs + weekShares.fat}%, var(--color-protein) ${weekShares.carbs + weekShares.fat}%)`,
                          }
                        : undefined
                    }
                  >
                    <img src="/assets/energy.gif" alt="Energy" />
                  </div>
                  <ul className="split-legend">
                    {MACROS.map(({ key, label }) => (
                      <li className={`dot dot-${key}`} key={key}>
                        {label} <b>{weekShares[key]}%</b>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="split-rows">
                  {MACROS.map(({ key, label, tone }) => {
                    const grams = plannedDays ? week[key] / plannedDays : 0;
                    return (
                      <div className="macro-row" key={key}>
                        <div className="macro-row-head">
                          <span className={`dot dot-${key}`}>{label}</span>
                          <span>
                            <b>{format(grams)}</b>
                            {targets ? ` / ${format(targets[key])}` : ""} g a day
                          </span>
                        </div>
                        {targets && <Progress value={percent(grams, targets[key])} color={tone} />}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )
      ) : (
        <div className="stats-stack">
          <section className="day-picker" aria-label="Pick a day">
            {days.map((day, index) => (
              <button
                key={day.id}
                aria-pressed={selectedDay === day.id}
                onClick={() => setSelectedDay(day.id)}
              >
                <span>{day.name}</span>
                <small>{format(daily[index].kcal)} kcal</small>
              </button>
            ))}
          </section>

          {dayIsEmpty ? (
            <EmptyState go={go} />
          ) : (
            <div className="stats-row">
              <section className="card stat-card glance-card" aria-label={`${selectedDayName} at a glance`}>
                <div className="card-head">
                  <h2>{selectedDayName} at a glance</h2>
                  <button className="text-link" onClick={() => go("planner")}>
                    Open in planner
                  </button>
                </div>
                <div className="glance-body">
                  <div className="glance-ring">
                    <div
                      className="stat-ring"
                      style={{ "--filled": `${percent(selectedTotals.kcal, targets?.kcal)}%` } as React.CSSProperties}
                    >
                      <b>{format(selectedTotals.kcal)}</b>
                      <span>{targets ? `of ${format(targets.kcal)} kcal` : "kcal planned"}</span>
                    </div>
                    {targets && (
                      <p className="glance-left">
                        {left >= 0 ? `${format(left)} kcal left` : `${format(-left)} kcal over`}
                      </p>
                    )}
                  </div>
                  <div className="glance-macros">
                    {MACROS.map(({ key, label, tone }) => (
                      <div className="macro-row" key={key}>
                        <div className="macro-row-head">
                          <span className={`dot dot-${key}`}>{label}</span>
                          <span>
                            <b>{format(selectedTotals[key])}</b>
                            {targets ? ` / ${format(targets[key])}` : ""} g
                          </span>
                        </div>
                        {targets && (
                          <Progress value={percent(selectedTotals[key], targets[key])} color={tone} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="card stat-card meal-card-stat" aria-label="By meal">
                <h2>By meal</h2>
                <div className="by-meal">
                  {slotNutrition.map(({ slot, nutrition }) => (
                    <div className="by-meal-row" key={slot.id}>
                      <span>{slot.label}</span>
                      {nutrition.kcal > 0 ? (
                        <>
                          <Progress value={Math.round((nutrition.kcal / biggestSlot) * 100)} />
                          <b>{format(nutrition.kcal)} kcal</b>
                        </>
                      ) : (
                        <em>Nothing planned</em>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </>
  );
}
