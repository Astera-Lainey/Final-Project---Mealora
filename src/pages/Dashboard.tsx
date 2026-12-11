import type { CSSProperties } from "react";
import type { Page, Slot } from "../types";
import { MealIcon } from "../components/MealIcon";
import { BalanceBanner } from "../components/BalanceBanner";
import { useProfileStore } from "../store/useProfileStore";
import { usePlanStore } from "../store/usePlanStore";
import { useViewStore } from "../store/useViewStore";
import { useTargets } from "../store/useTargets";
import { days, findFood, format, selectDayNutrition, slots, today } from "../nutrition";
import heroNoodles from "../assets/hero-noodles.jpg";

type Macro = "protein" | "carbs" | "fat";
const MACROS: { key: Macro; label: string }[] = [
  { key: "protein", label: "Protein" },
  { key: "carbs", label: "Carbs" },
  { key: "fat", label: "Fat" },
];
// The day in time order (the shared slot list puts snacks last), each with a soft tint.
const STOPS: { id: Slot; tint: string }[] = [
  { id: "breakfast", tint: "var(--color-card-apricot)" },
  { id: "lunch", tint: "var(--color-card-sage)" },
  { id: "snack", tint: "var(--color-carbs-tint)" },
  { id: "dinner", tint: "var(--color-protein-tint)" },
];
const JAR_FILL_HEIGHT = 84; // the inside of the jar, in SVG units
const BAR_MAX = 80; // the tallest bar, in px

function timeOfDay(hour: number) {
  if (hour >= 5 && hour < 12) return { word: "Morning", greeting: "Good morning," };
  if (hour >= 12 && hour < 18) return { word: "Afternoon", greeting: "Good afternoon," };
  return { word: "Evening", greeting: "Welcome home," }; // 18:00 onwards, including the small hours
}

// "Wednesday 9 December", built from parts so the comma some locales add is never there.
function fullDate(date: Date) {
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-GB", options);
  return `${part({ weekday: "long" })} ${part({ day: "numeric" })} ${part({ month: "long" })}`;
}

function Jar({ macro, label, planned, target }: { macro: Macro; label: string; planned: number; target?: number }) {
  const ratio = target ? Math.min(1, planned / target) : 0; // capped at 100%
  const fill = ratio * JAR_FILL_HEIGHT;
  const clip = `jar-clip-${macro}`;
  return (
    <div className="jar">
      <svg
        viewBox="0 0 80 112"
        role="img"
        aria-label={`${label}: ${format(planned)} of ${target === undefined ? "no" : format(target)} grams`}
      >
        <defs>
          <clipPath id={clip}>
            <rect x="12" y="22" width="56" height="84" rx="14" />
          </clipPath>
        </defs>
        <rect className="jar-fill" x="0" y={106 - fill} width="80" height={fill} clipPath={`url(#${clip})`} style={{ fill: `var(--color-${macro})` }} />
        <rect className="jar-lid" x="22" y="4" width="36" height="14" rx="5" />
        <rect className="jar-body" x="12" y="22" width="56" height="84" rx="14" />
      </svg>
      <b className={`tone-${macro}`}>
        {format(planned)}
        {target !== undefined ? ` / ${format(target)}` : ""} g
      </b>
      <span>{label}</span>
    </div>
  );
}

export function Dashboard({ go, openSetup }: { go: (p: Page) => void; openSetup: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const items = usePlanStore((s) => s.items);
  const targets = useTargets();
  const name = profile?.name.trim();
  const now = new Date();
  const { word, greeting } = timeOfDay(now.getHours());

  const todayItems = items.filter((item) => item.day === today && findFood(item.foodId));
  const todayKcal = selectDayNutrition(items, today).kcal;
  const totals = selectDayNutrition(items, today);
  const weekKcal = days.map((day) => selectDayNutrition(items, day.id).kcal);

  const openPlanner = (day = today, slot: Slot | null = null) => {
    useViewStore.getState().setViewedDay(day);
    useViewStore.getState().setFocusSlot(slot);
    go("planner");
  };

  const stops = STOPS.map(({ id, tint }) => {
    const slotItems = todayItems.filter((item) => item.slot === id);
    return {
      id,
      tint,
      label: slots.find((slot) => slot.id === id)?.label ?? id,
      names: slotItems.map((item) => findFood(item.foodId)?.name).join(", "),
      kcal: selectDayNutrition(slotItems, today).kcal,
      planned: slotItems.length > 0,
    };
  });
  const nextEmpty = stops.find((stop) => !stop.planned);
  // The green line runs up to the next meal still to come (all the way when everything is planned).
  const nextIndex = nextEmpty ? stops.indexOf(nextEmpty) : stops.length - 1;

  const weekScale = targets?.kcal ?? Math.max(1, ...weekKcal);

  return (
    <>
      <section className="welcome">
        <div className="welcome-text">
          <p>{`${fullDate(now)} · ${word}`}</p>
          <h1>{name ? `${greeting} ${name}` : greeting}</h1>
          {targets && (
            <p className="welcome-left">
              <b>{format(Math.abs(targets.kcal - todayKcal))}</b>
              {` kcal ${targets.kcal - todayKcal >= 0 ? "left" : "over"} today`}
            </p>
          )}
          <button
            className="pill orange-bg"
            onClick={() => {
              if (!profile) openSetup();
              else if (nextEmpty) openPlanner(today, nextEmpty.id);
              else openPlanner();
            }}
          >
            {profile ? "Plan meal" : "Set up profile"}
          </button>
        </div>
        <div className="welcome-photo">
          <img src={heroNoodles} alt="A bowl of vegetable noodles with cherry tomatoes" />
        </div>
      </section>

      <div className="dash-stack">
        <BalanceBanner />
        <section className="card dash-card" aria-label="Your day so far">
          <div className="card-head">
            <h2>Your day so far</h2>
            <p className="day-count">
              {targets ? (
                <>
                  <b>{format(todayKcal)}</b>
                  {` of ${format(targets.kcal)} kcal · ${Math.round((todayKcal / targets.kcal) * 100)}%`}
                </>
              ) : (
                <>
                  <b>{format(todayKcal)}</b>
                  {" kcal planned · "}
                  <button className="text-link" onClick={openSetup}>
                    Set up goals
                  </button>
                </>
              )}
            </p>
          </div>
          <div className="stops">
            <div className="stops-line" aria-hidden="true">
              <i style={{ width: `${(nextIndex / (stops.length - 1)) * 100}%` }} />
            </div>
            {stops.map((stop) => (
              <div className="stop" key={stop.id}>
                <div
                  className={stop.planned ? "stop-circle" : "stop-circle is-empty"}
                  style={{ "--tint": stop.tint } as CSSProperties}
                >
                  <MealIcon size={100} slot={stop.id} />
                </div>
                <b>{stop.label}</b>
                {stop.planned ? (
                  <>
                    <span className="stop-names" title={stop.names}>
                      {stop.names}
                    </span>
                    <b className="stop-kcal">{format(stop.kcal)} kcal</b>
                  </>
                ) : (
                  <>
                    <span>Still to plan</span>
                    <button className="add-small" onClick={() => openPlanner(today, stop.id)}>
                      + Add
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="dash-columns">
          <section className="card dash-card dash-jars" aria-label="Today's pantry jars">
            <h2>Today’s pantry jars</h2>
            <div className="jars">
              {MACROS.map(({ key, label }) => (
                <Jar key={key} macro={key} label={label} planned={totals[key]} target={targets?.[key]} />
              ))}
            </div>
          </section>

          <section className="card dash-card dash-week" aria-label="This week">
            <div className="card-head">
              <h2>This week</h2>
              <button className="text-link" onClick={() => openPlanner()}>
                Open planner
              </button>
            </div>
            <div className="week-bars">
              {days.map((day, index) => {
                const kcal = weekKcal[index];
                const isToday = day.id === today;
                return (
                  <button
                    key={day.id}
                    className={isToday ? "is-today" : ""}
                    aria-label={`${day.name}: ${format(kcal)} kcal. Open in the planner`}
                    onClick={() => openPlanner(day.id)}
                  >
                    <i style={{ height: kcal > 0 ? Math.max(6, Math.min(1, kcal / weekScale) * BAR_MAX) : 6 }} className={kcal > 0 ? "" : "is-empty"} />
                    <span>{day.id}</span>
                  </button>
                );
              })}
            </div>
            {targets && <small className="week-note">Daily target: {format(targets.kcal)} kcal</small>}
          </section>
        </div>
      </div>
    </>
  );
}
