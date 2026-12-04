import type { Page, Profile } from "../types";
import { Header } from "../components/layout/Header";
import { Progress } from "../components/Progress";
import { Metric } from "../components/Metric";
import { Macro } from "../components/Macro";

export function Dashboard({
  profile,
  go,
  openSetup,
}: {
  profile: Profile | null;
  go: (p: Page) => void;
  openSetup: () => void;
}) {
  const name = profile?.name.trim();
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
          <div className="remaining">
            <p>No meals planned for today yet.</p>
            <button className="pill dark mt-4" onClick={() => go("planner")}>
              Open Weekly Planner&nbsp; →
            </button>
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
          <img src="/assets/2b5f6.png" alt="Fresh avocado" />
        </article>
      </section>
    </>
  );
}
