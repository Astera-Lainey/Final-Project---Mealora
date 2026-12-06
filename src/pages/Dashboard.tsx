import type { Page } from "../types";
import { Header } from "../components/layout/Header";
import { Progress } from "../components/Progress";
import { Metric } from "../components/Metric";
import { Macro } from "../components/Macro";
import { FoodImage } from "../components/FoodImage";
import { BalanceBanner } from "../components/BalanceBanner";
import { useProfileStore } from "../store/useProfileStore";
import { usePlanStore } from "../store/usePlanStore";
import {
  countMeals,
  days,
  findFood,
  foodLabel,
  format,
  percent,
  slots,
  today,
  totals,
  selectDayNutrition,
} from "../nutrition";
import { useTargets } from "../store/useTargets";

export function Dashboard({ go, openSetup }: { go: (p: Page) => void; openSetup: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const items = usePlanStore((s) => s.items);
  const name = profile?.name.trim();
  const todayItems = items.filter((item) => item.day === today);
  const todayTotals = selectDayNutrition(items, today);
  const targets = useTargets();
  const hasFood = (day: string) => items.some((item) => item.day === day && findFood(item.foodId));
  const note = (grams: number | undefined) =>
    grams === undefined ? "no target yet" : `of ${grams} g target`;
  // Items whose food is unknown are left out, so the empty message can appear.
  const menu = slots.flatMap((slot) =>
    todayItems
      .filter((item) => item.slot === slot.id && findFood(item.foodId))
      .map((item) => ({ item, slot })),
  );
  return (
    <>
      <Header
        eyebrow="YOUR DAILY DOSE OF GOOD"
        title={name ? `Good morning, ${name}` : "Good morning"}
        subtitle="Let’s make room for a nourishing day."
      />
      <BalanceBanner />
      <section className="dashboard-grid">
        <article className="card goals-card">
          {profile && targets ? (
            <>
              <p className="eyebrow pale">YOUR GOALS</p>
              <h2>Your kind of balance.</h2>
              <p className="pale">
                {profile.goal} · {profile.activity}
              </p>
              <div className="goal-values">
                <Metric value={format(targets.kcal)} label="kcal / day" tone="calories" />
                <Metric value={`${targets.protein} g`} label="protein" tone="protein" />
                <Metric value={`${targets.carbs} g`} label="carbs" tone="carbs" />
                <Metric value={`${targets.fat} g`} label="fat" tone="fat" />
              </div>
              <button className="pill light" onClick={openSetup}>
                Edit goals
              </button>
              <span className="balance-note">Weekly balance · {format(targets.kcal * 7)} kcal</span>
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
          <div className="week-labels">
            {days.map((day) => (
              <span className={day.id === today ? "today" : ""} key={day.id}>
                {day.id[0]}
              </span>
            ))}
          </div>
          <div className="week-bars">
            {days.map((day) => (
              <i
                key={day.id}
                className={hasFood(day.id) ? "planned-day" : ""}
                role="img"
                aria-label={`${day.name}: ${hasFood(day.id) ? "planned" : "nothing planned"}`}
              />
            ))}
          </div>
          <small>A little intention goes a long way.</small>
        </article>
        <article className="card nutrition-card">
          <div className="section-heading">
            <h2>Today, in balance</h2>
            <span>{days.find((day) => day.id === today)?.name.toUpperCase()}</span>
          </div>
          {menu.length === 0 ? (
            <div className="empty-prompt">
              <p>Nothing on the menu yet.</p>
              <button
                className={`pill ${targets ? "orange-bg" : "dark"}`}
                onClick={() => go("planner")}
              >
                Add your first meal →
              </button>
            </div>
          ) : (
            <div className="nutrition-inner">
              <div className="calorie-box">
                <b>{format(todayTotals.kcal)}</b>
                <span>kcal planned today</span>
                <Progress value={percent(todayTotals.kcal, targets?.kcal)} />
              </div>
              <Macro
                color="protein"
                name="Protein"
                value={`${format(todayTotals.protein)} g`}
                note={note(targets?.protein)}
                progress={percent(todayTotals.protein, targets?.protein)}
              />
              <Macro
                name="Carbs"
                value={`${format(todayTotals.carbs)} g`}
                note={note(targets?.carbs)}
                progress={percent(todayTotals.carbs, targets?.carbs)}
                color="carbs"
              />
              <Macro
                name="Fat"
                value={`${format(todayTotals.fat)} g`}
                note={note(targets?.fat)}
                progress={percent(todayTotals.fat, targets?.fat)}
                color="fat"
              />
            </div>
          )}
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
                    <FoodImage food={food} size={72} />
                    <small className="block">{slot.label.toUpperCase()}</small>
                    <h3>{foodLabel(food, item.grams)}</h3>
                    <p>{item.grams} g</p>
                    <p className="tone-calories">{`${format(totals([item]).kcal)} kcal`}</p>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="remaining">
              <p>No meals planned for today yet.</p>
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
