import { useMemo, useState, type KeyboardEvent } from "react";
import { Field } from "../components/Field";
import { MacroBar } from "../components/MacroBar";
import { NumberInput } from "../components/NumberInput";
import { Header } from "../components/layout/Header";
import { bmiCategory, checkBasics, checkTargets, genders, goalLimits, limits, NAME_LIMIT } from "../validation";
import { calculateTargets, days, format, goalAdjustments, type Targets } from "../nutrition";
import { useProfileStore } from "../store/useProfileStore";
import type { Profile as UserProfile } from "../types";

type GoalKey = keyof typeof goalLimits; // kcal, protein, carbs, fat
type Mode = "recommended" | "custom";

// What is stored stays the same ("Maintain weight", "Lightly active", ...). Only the labels change.
const GOALS = [
  { value: "Lose weight", label: "Lose weight" },
  { value: "Maintain weight", label: "Maintain" },
  { value: "Gain weight", label: "Gain weight" },
];
const ACTIVITIES = [
  { value: "Sedentary", label: "Sedentary", hint: "Desk job" },
  { value: "Lightly active", label: "Light", hint: "1–2 workouts" },
  { value: "Moderately active", label: "Moderate", hint: "3–4 workouts" },
  { value: "Very active", label: "Active", hint: "5+ workouts" },
  { value: "Extremely active", label: "Very active", hint: "Physical job" },
];
const SEX_LABEL: Record<string, string> = { Woman: "Female", Man: "Male" };
const TARGET_FIELDS: { key: Exclude<GoalKey, "kcal">; label: string; kcalPerGram: number }[] = [
  { key: "protein", label: "Protein", kcalPerGram: 4 },
  { key: "carbs", label: "Carbs", kcalPerGram: 4 },
  { key: "fat", label: "Fat", kcalPerGram: 9 },
];

// The form: numbers stay as text while editing, so a cleared box stays empty instead of becoming 0.
type Form = {
  name: string;
  weight: string;
  height: string;
  age: string;
  gender: string;
  goal: string;
  activity: string;
  mode: Mode;
  custom: Record<GoalKey, string>; // the typed custom goals
  customTouched: boolean; // false: the custom boxes still hold a copy of the recommended values
};

const targetsText = (targets: Targets | null): Record<GoalKey, string> => ({
  kcal: targets ? String(targets.kcal) : "",
  protein: targets ? String(targets.protein) : "",
  carbs: targets ? String(targets.carbs) : "",
  fat: targets ? String(targets.fat) : "",
});

function formFromStore(profile: UserProfile, customTargets: Targets | null): Form {
  return {
    name: profile.name,
    weight: String(profile.weight),
    height: String(profile.height),
    age: String(profile.age),
    // A saved gender that is no longer offered counts as not chosen.
    gender: genders.includes(profile.gender) ? profile.gender : "",
    goal: profile.goal,
    activity: profile.activity,
    mode: customTargets ? "custom" : "recommended",
    custom: targetsText(customTargets ?? calculateTargets(profile)),
    customTouched: customTargets !== null,
  };
}

// What counts as a change: the custom boxes only matter while Custom is on.
const comparable = (form: Form) =>
  JSON.stringify({
    name: form.name.trim(),
    weight: form.weight.trim(),
    height: form.height.trim(),
    age: form.age.trim(),
    gender: form.gender,
    goal: form.goal,
    activity: form.activity,
    mode: form.mode,
    custom:
      form.mode === "custom"
        ? { kcal: form.custom.kcal.trim(), protein: form.custom.protein.trim(), carbs: form.custom.carbs.trim(), fat: form.custom.fat.trim() }
        : null,
  });

function customError(key: GoalKey, text: string): string {
  const value = text.trim();
  if (!value) return "Required.";
  const number = Number(value);
  if (!Number.isFinite(number)) return "Enter a number.";
  if (number < 0) return "Can't be negative.";
  const { min, max } = goalLimits[key];
  return number < min || number > max ? `Must be ${min}–${max}.` : "";
}

// A row of choices that behaves like radio buttons: one is checked, arrow keys move between them.
function Choices({
  label,
  className,
  options,
  value,
  onChange,
}: {
  label: string;
  className: string;
  options: { value: string; label: string; hint?: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  // Arrow keys move the choice (and the focus) to the neighbour, like native radio buttons.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = ["ArrowRight", "ArrowDown"].includes(event.key)
      ? 1
      : ["ArrowLeft", "ArrowUp"].includes(event.key)
        ? -1
        : 0;
    if (!step) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const index = buttons.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    buttons[next].focus();
  };
  return (
    <div className={className} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (!value && index === 0) ? 0 : -1}
            className="choice"
            key={option.value}
            onClick={() => onChange(option.value)}
          >
            <b>{option.label}</b>
            {option.hint && <small>{option.hint}</small>}
          </button>
        );
      })}
    </div>
  );
}

const adjustmentHint = (kcal: number) =>
  kcal === 0 ? "No adjustment" : `${kcal < 0 ? "−" : "+"}${Math.abs(kcal)} kcal a day`;

export function Profile({ openSetup, onSaved }: { openSetup: () => void; onSaved: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const customTargets = useProfileStore((s) => s.customTargets);
  const setProfile = useProfileStore((s) => s.setProfile);
  const setCustomTargets = useProfileStore((s) => s.setCustomTargets);
  const resetCustomTargets = useProfileStore((s) => s.resetCustomTargets);

  // The page edits a copy. `draft` is null until something is touched, so the form always mirrors
  // the store until then; the store is written only by "Save changes".
  const stored = useMemo(
    () => (profile ? formFromStore(profile, customTargets) : null),
    [profile, customTargets],
  );
  const [draft, setDraft] = useState<Form | null>(null);
  const form = draft ?? stored;

  if (!form || !stored) {
    return (
      <>
        <Header title="Your goals" subtitle="Tell us about you, and we work out your daily targets." />
        <article className="card goals-empty">
          <h2>Complete your setup to see your goals</h2>
          <button className="pill orange-bg mt-6" onClick={openSetup}>
            Set Up&nbsp; →
          </button>
        </article>
      </>
    );
  }

  const edit = (patch: Partial<Form>) => setDraft({ ...form, ...patch });
  const dirty = draft !== null && comparable(draft) !== comparable(stored);

  const basics = checkBasics(form);
  const draftProfile: UserProfile | null = basics.valid
    ? {
        name: form.name.trim(),
        weight: Number(form.weight),
        height: Number(form.height),
        age: Number(form.age),
        gender: form.gender,
        goal: form.goal,
        activity: form.activity,
      }
    : null;
  // Worked out from the form as it is now, so the numbers follow what you change above.
  const recommended = draftProfile && calculateTargets(draftProfile);
  const custom = form.mode === "custom";
  const customErrors = (Object.keys(goalLimits) as GoalKey[]).reduce(
    (errors, key) => ({ ...errors, [key]: custom ? customError(key, form.custom[key]) : "" }),
    {} as Record<GoalKey, string>,
  );
  const customCheck = checkTargets(form.custom);
  const valid = basics.valid && (!custom || customCheck.targets !== null);

  // The numbers shown in the panel: typed ones while Custom is on (live), the calculated ones otherwise.
  const num = (text: string) => (Number.isFinite(Number(text)) ? Math.max(0, Number(text)) : 0);
  const shown: Targets | null = custom
    ? {
        kcal: num(form.custom.kcal),
        protein: num(form.custom.protein),
        carbs: num(form.custom.carbs),
        fat: num(form.custom.fat),
      }
    : recommended;

  const switchMode = (value: string) => {
    const mode = value as Mode;
    if (mode === form.mode) return;
    // Custom starts from the recommended numbers, unless the user has already typed their own.
    if (mode === "custom" && !form.customTouched) {
      edit({ mode, custom: targetsText(recommended ?? customTargets) });
    } else {
      edit({ mode });
    }
  };
  const setCustom = (key: GoalKey, value: string) =>
    edit({ custom: { ...form.custom, [key]: value }, customTouched: true });

  const save = () => {
    if (!draftProfile || !dirty || !valid) return;
    setProfile(draftProfile);
    if (custom && customCheck.targets) setCustomTargets(customCheck.targets);
    else resetCustomTargets(); // Recommended: the calculated goals are used again
    setDraft(null);
    onSaved();
  };

  const bmiText =
    basics.bmi === null
      ? "BMI · enter your weight and height"
      : `BMI, ${bmiCategory(basics.bmi).replace(/^\w/, (c) => c.toLowerCase())} · a guide, not a full measure of health`;
  const share = (grams: number, kcalPerGram: number, kcal: number) =>
    kcal > 0 ? Math.round(((grams * kcalPerGram) / kcal) * 100) : 0;

  return (
    <>
      <Header title="Your goals" subtitle="Tell us about you, and we work out your daily targets." />
      <section className="goals-layout">
        <div className="goals-main">
          <article className="card goals-step">
            <h2>1 · About you</h2>
            <div className="fields">
              <Field label="Name">
                <input
                  value={form.name}
                  maxLength={NAME_LIMIT}
                  autoComplete="name"
                  onChange={(e) => edit({ name: e.target.value })}
                />
              </Field>
            </div>
            <div className="fields about-row">
              <Field label="Weight (kg)">
                <NumberInput
                  {...limits.weight}
                  preserveRawValue
                  ariaInvalid={!!basics.errors.weight}
                  ariaDescribedBy={basics.errors.weight ? "goals-weight-error" : undefined}
                  value={form.weight}
                  onChange={(value) => edit({ weight: value })}
                />
                {basics.errors.weight && (
                  <small id="goals-weight-error" className="error" role="alert">
                    {basics.errors.weight}
                  </small>
                )}
              </Field>
              <Field label="Height (cm)">
                <NumberInput
                  {...limits.height}
                  preserveRawValue
                  ariaInvalid={!!basics.errors.height}
                  ariaDescribedBy={basics.errors.height ? "goals-height-error" : undefined}
                  value={form.height}
                  onChange={(value) => edit({ height: value })}
                />
                {basics.errors.height && (
                  <small id="goals-height-error" className="error" role="alert">
                    {basics.errors.height}
                  </small>
                )}
              </Field>
              <Field label="Age">
                <NumberInput
                  {...limits.age}
                  step={1}
                  preserveRawValue
                  ariaInvalid={!!basics.errors.age}
                  ariaDescribedBy={basics.errors.age ? "goals-age-error" : undefined}
                  value={form.age}
                  onChange={(value) => edit({ age: value })}
                />
                {basics.errors.age && (
                  <small id="goals-age-error" className="error" role="alert">
                    {basics.errors.age}
                  </small>
                )}
              </Field>
              <Field label="Sex">
                <select
                  value={form.gender}
                  aria-invalid={!!basics.errors.gender}
                  aria-describedby={basics.errors.gender ? "goals-sex-error" : undefined}
                  onChange={(e) => edit({ gender: e.target.value })}
                >
                  <option value="">Select...</option>
                  {genders.map((x) => (
                    <option value={x} key={x}>
                      {SEX_LABEL[x] ?? x}
                    </option>
                  ))}
                </select>
                {basics.errors.gender && (
                  <small id="goals-sex-error" className="error" role="alert">
                    {basics.errors.gender}
                  </small>
                )}
              </Field>
            </div>
            <div className="bmi-strip">
              <b>{basics.bmi === null ? "—" : basics.bmi.toFixed(1)}</b>
              <span>{bmiText}</span>
            </div>
          </article>

          <article className="card goals-step">
            <h2>2 · Your goal</h2>
            <Choices
              label="Goal"
              className="choice-row goal-choices"
              value={form.goal}
              onChange={(goal) => edit({ goal })}
              options={GOALS.map((goal) => ({
                ...goal,
                hint: adjustmentHint(goalAdjustments[goal.value] ?? 0),
              }))}
            />
            <h3 className="choice-label">
              Activity level
            </h3>
            <Choices
              label="Activity level"
              className="choice-row activity-choices"
              value={form.activity}
              onChange={(activity) => edit({ activity })}
              options={ACTIVITIES}
            />
          </article>
        </div>

        <aside className="targets-panel" id="profile-goals">
          <h2>3 · Daily targets</h2>
          <Choices
            label="Target mode"
            className="mode-switch"
            value={form.mode}
            onChange={switchMode}
            options={[
              { value: "recommended", label: "Recommended" },
              { value: "custom", label: "Custom" },
            ]}
          />
          <div className="targets-kcal">
            {custom ? (
              <label>
                <span>Calories (kcal)</span>
                <NumberInput
                  {...goalLimits.kcal}
                  ariaInvalid={!!customErrors.kcal}
                  ariaDescribedBy={customErrors.kcal ? "target-kcal-error" : undefined}
                  value={form.custom.kcal}
                  onChange={(value) => setCustom("kcal", value)}
                />
                {customErrors.kcal && (
                  <small id="target-kcal-error" className="error" role="alert">
                    {customErrors.kcal}
                  </small>
                )}
              </label>
            ) : (
              <b>{shown ? `${format(shown.kcal)} kcal` : "—"}</b>
            )}
            <small>{shown ? `${format(shown.kcal * days.length)} kcal per week` : "Fill in your details above"}</small>
          </div>
          {shown && <MacroBar food={shown} />}
          <ul className="targets-rows">
            {TARGET_FIELDS.map(({ key, label, kcalPerGram }) => (
              <li key={key}>
                <span className={`dot dot-${key}`}>{label}</span>
                {custom ? (
                  <label className="target-input">
                    <span className="sr-only">{label} (g)</span>
                    <NumberInput
                      {...goalLimits[key]}
                      ariaInvalid={!!customErrors[key]}
                      ariaDescribedBy={customErrors[key] ? `target-${key}-error` : undefined}
                      value={form.custom[key]}
                      onChange={(value) => setCustom(key, value)}
                    />
                    g
                  </label>
                ) : (
                  <b>{shown ? `${format(shown[key])} g` : "—"}</b>
                )}
                <span className="target-share">
                  {shown ? `${share(shown[key], kcalPerGram, shown.kcal)}%` : "—"}
                </span>
                {customErrors[key] && (
                  <small id={`target-${key}-error`} className="error" role="alert">
                    {label}: {customErrors[key]}
                  </small>
                )}
              </li>
            ))}
          </ul>
          <p className="targets-note">
            {custom
              ? "Your own numbers replace the recommended ones in the planner, dashboard and statistics."
              : "Worked out from your profile, goal and activity. Switch to Custom to set your own numbers."}
          </p>
        </aside>
      </section>

      <div className="save-bar">
        <p>
          {dirty ? "You have unsaved changes" : "All changes saved"} · Targets are estimates, not
          medical advice.
        </p>
        <div className="save-actions">
          <button className="pill secondary" disabled={!dirty} onClick={() => setDraft(null)}>
            Discard
          </button>
          <button className="pill orange-bg" disabled={!dirty || !valid} onClick={save}>
            Save changes
          </button>
        </div>
      </div>
    </>
  );
}
