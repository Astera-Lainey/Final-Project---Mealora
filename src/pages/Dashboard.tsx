import type { Page } from "../types";
import { Header } from "../components/layout/Header";
import { Progress } from "../components/Progress";
import { Metric } from "../components/Metric";
import { Macro } from "../components/Macro";
import { useProfileStore } from "../store/useProfileStore";
import { usePlanStore } from "../store/usePlanStore";
import {
  countMeals,
  dailyTargets,
  days,
  findFood,
  format,
  percent,
  slots,
  today,
  totals,
} from "../nutrition";

export function Dashboard({ go, openSetup }: { go: (p: Page) => void; openSetup: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const items = usePlanStore((s) => s.items);
  const name = profile?.name.trim();
  const todayItems = items.filter((item) => item.day === today);
  const todayTotals = totals(todayItems);
  const menu = slots.flatMap((slot) =>
    todayItems.filter((item) => item.slot === slot.id).map((item) => ({ item, slot })),
  );
  return (
    <>
      <Header
        eyebrow="YOUR DAILY DOSE OF GOOD"
        title={name ? `Good morning, ${name}` : "Good morning"}
        subtitle="Let’s make room for a nourishing day."
        onProfile={() => go("profile")}
      />
      <section className="dashboard-grid">
        <article className="card goals-card">
          {profile ? (
            <>
              <p className="eyebrow pale">YOUR GOALS</p>
              <h2>Your kind of balance.</h2>
              <p className="pale">
                {profile.goal} · {profile.activity}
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
              <img src="/assets/8cd15.png" alt="Avocado toast" />
            </div>
          )}
        </article>
        <article className="card week-card">
          <h2>A week of little wins</h2>
          <p className="eyebrow muted">YOUR PLAN SO FAR</p>
          <div>
            <b>{countMeals(items)}</b>
            <span>meals planned</span>
          </div>
          <div className="week-bars">
            {days.map((day) => {
              const kcal = totals(items.filter((item) => item.day === day.id)).kcal;
              return (
                <i
                  key={day.id}
                  className={day.id === today ? "today" : ""}
                  style={{ height: 6 + percent(kcal, dailyTargets.kcal) * 0.32 }}
                />
              );
            })}
          </div>
          <div className="week-labels">
            {days.map((day) => (
              <span key={day.id}>{day.id[0]}</span>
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
              <b>{format(todayTotals.kcal)}</b>
              <span>kcal planned today</span>
              <Progress value={percent(todayTotals.kcal, dailyTargets.kcal)} />
            </div>
            <Macro
              name="Protein"
              value={`${format(todayTotals.protein)} g`}
              note={`of ${dailyTargets.protein} g target`}
              progress={percent(todayTotals.protein, dailyTargets.protein)}
            />
            <Macro
              name="Carbs"
              value={`${format(todayTotals.carbs)} g`}
              note={`of ${dailyTargets.carbs} g target`}
              progress={percent(todayTotals.carbs, dailyTargets.carbs)}
              color="orange"
            />
            <Macro
              name="Fat"
              value={`${format(todayTotals.fat)} g`}
              note={`of ${dailyTargets.fat} g target`}
              progress={percent(todayTotals.fat, dailyTargets.fat)}
              color="gold"
            />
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
          {menu.length ? (
            <div className="meal-cards">
              {menu.map(({ item, slot }) => {
                const food = findFood(item.foodId);
                if (!food) return null;
                return (
                  <article className="meal-card" key={item.id}>
                    {food.image && <img src={`/assets/${food.image}`} alt="" />}
                    <small className="block">{slot.label.toUpperCase()}</small>
                    <h3>{food.name}</h3>
                    <p>{`${item.grams} g · ${format(totals([item]).kcal)} kcal`}</p>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="remaining">
              <p>No meals planned for today yet.</p>
              <button className="pill dark mt-4" onClick={() => go("planner")}>
                Open Weekly Planner&nbsp; →
              </button>
            </div>
          )}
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
          <img src="/assets/2b5f6.png" alt="Fresh avocado" />
        </article>
      </section>
    </>
  );
}
