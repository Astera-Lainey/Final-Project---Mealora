import { useState } from "react";
import type { Page } from "../types";
import { Header } from "../components/layout/Header";

export function Statistics({ go }: { go: (p: Page) => void }) {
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
