import { useState } from "react";
import type { Profile as UserProfile } from "../types";
import { Header } from "../components/layout/Header";
import { Field } from "../components/Field";
import { NumberInput } from "../components/NumberInput";
import { bmiCategory, checkBasics, checkTargets, genders, goalLimits, limits, NAME_LIMIT } from "../validation";
import { useProfileStore } from "../store/useProfileStore";
import { useTargets } from "../store/useTargets";
import { targetRows } from "../nutrition";

export function Profile({ openSetup, onSaved }: { openSetup: () => void; onSaved: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const targets = useTargets(); // from the saved profile, so it changes after saving
  const setProfile = useProfileStore((s) => s.setProfile);
  const customTargets = useProfileStore((s) => s.customTargets);
  const setCustomTargets = useProfileStore((s) => s.setCustomTargets);
  const resetCustomTargets = useProfileStore((s) => s.resetCustomTargets);
  // The goal boxes show the goals in use until the user types; then this holds what they typed.
  const [goalDraft, setGoalDraft] = useState<Record<keyof typeof goalLimits, string> | null>(null);
  const [goalsAttempted, setGoalsAttempted] = useState(false);
  const goalText = goalDraft ?? {
    kcal: String(targets?.kcal ?? ""),
    protein: String(targets?.protein ?? ""),
    carbs: String(targets?.carbs ?? ""),
    fat: String(targets?.fat ?? ""),
  };
  const goalCheck = checkTargets(goalText);
  const saveGoals = () => {
    if (!goalCheck.targets) {
      setGoalsAttempted(true); // show the message, save nothing
      return;
    }
    setCustomTargets(goalCheck.targets);
    setGoalDraft(null);
    setGoalsAttempted(false);
    onSaved();
  };
  const resetGoals = () => {
    resetCustomTargets();
    setGoalDraft(null);
    setGoalsAttempted(false);
    onSaved();
  };
  // Numbers stay as text while editing, so a cleared box stays empty instead of becoming 0.
  const [about, setAbout] = useState(
    () =>
      profile && {
        ...profile,
        // A saved gender that is no longer offered counts as not chosen.
        gender: genders.includes(profile.gender) ? profile.gender : "",
        weight: String(profile.weight),
        height: String(profile.height),
        age: String(profile.age),
      },
  );
  const [saveAttempted, setSaveAttempted] = useState(false);
  const basics = about && checkBasics(about);
  const error = saveAttempted ? basics?.error : "";
  const update = (key: keyof UserProfile, value: string) =>
    setAbout((current) => current && { ...current, [key]: value });
  const save = () => {
    // Nothing is saved while the profile is invalid.
    if (basics?.error) {
      setSaveAttempted(true);
      return;
    }
    setSaveAttempted(false);
    if (about) {
      setProfile({
        ...about,
        name: about.name.trim(),
        weight: Number(about.weight),
        height: Number(about.height),
        age: Number(about.age),
      });
    }
    onSaved();
  };
  return (
    <>
      <Header eyebrow="PROFILE" title="Made for you." subtitle="Your goals and your rhythm." />
      <section className="profile-layout">
        {about ? (
          <>
            <article className="card basics">
              <h2>The basics, beautifully you.</h2>
              <p>Keep your profile up to date for recommendations that fit.</p>
              <div className="fields">
                <Field label="Full name">
                  <input
                    value={about.name}
                    maxLength={NAME_LIMIT}
                    autoComplete="name"
                    onChange={(e) => update("name", e.target.value)}
                  />
                </Field>
              </div>
              <div className="fields four">
                <Field label="Weight (kg)">
                  <NumberInput
                    {...limits.weight}
                    value={about.weight}
                    onChange={(value) => update("weight", value)}
                  />
                </Field>
                <Field label="Height (cm)">
                  <NumberInput
                    {...limits.height}
                    value={about.height}
                    onChange={(value) => update("height", value)}
                  />
                </Field>
                <Field label="Age">
                  <NumberInput
                    {...limits.age}
                    value={about.age}
                    onChange={(value) => update("age", value)}
                  />
                </Field>
                <Field label="Gender">
                  <select value={about.gender} onChange={(e) => update("gender", e.target.value)}>
                    <option value="">Select...</option>
                    {genders.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </article>
            <article className="card balance-card min-[1101px]:row-span-2">
              <h2>Your daily balance</h2>
              {targets ? (
                <>
                  <div className="balance-table">
                    <span />
                    <small>DAILY</small>
                    <small>WEEKLY</small>
                    {targetRows(targets).flatMap((row) =>
                      row.map((x, i) =>
                        i ? (
                          <span key={`${row[0]} ${i}`}>{x}</span>
                        ) : (
                          <b className={`dot dot-${row[0].toLowerCase()}`} key={row[0]}>
                            {x}
                          </b>
                        ),
                      ),
                    )}
                  </div>
                  <small>
                    {customTargets
                      ? "These are your own goals."
                      : "Estimated from your saved profile. A starting point, not a strict rule."}
                  </small>
                  {/* Your own goals replace the estimate everywhere (planner, dashboard, statistics). */}
                  <div className="goal-editor">
                    <h3>Set your own goals</h3>
                    <div className="fields two">
                      {(
                        [
                          ["kcal", "Calories (kcal)"],
                          ["protein", "Protein (g)"],
                          ["carbs", "Carbs (g)"],
                          ["fat", "Fat (g)"],
                        ] as const
                      ).map(([key, label]) => (
                        <Field label={label} key={key}>
                          <NumberInput
                            {...goalLimits[key]}
                            value={goalText[key]}
                            onChange={(value) => setGoalDraft({ ...goalText, [key]: value })}
                          />
                        </Field>
                      ))}
                    </div>
                    {goalsAttempted && goalCheck.error && (
                      <span className="error mt-2 block" role="alert">
                        {goalCheck.error}
                      </span>
                    )}
                    <div className="goal-actions">
                      <button className="pill orange-bg" onClick={saveGoals}>
                        Save goals
                      </button>
                      <button className="pill" onClick={resetGoals} disabled={!customTargets}>
                        Reset to recommended
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-6">Save your profile to see your daily balance.</div>
              )}
            </article>
            <article className="card rhythm">
              <h2>Your rhythm. Your goal.</h2>
              <div className="fields two">
                <Field label="Current goal">
                  <select value={about.goal} onChange={(e) => update("goal", e.target.value)}>
                    <option>Lose weight</option>
                    <option>Maintain weight</option>
                    <option>Gain weight</option>
                  </select>
                </Field>
                <Field label="Activity level">
                  <select
                    value={about.activity}
                    onChange={(e) => update("activity", e.target.value)}
                  >
                    {[
                      "Sedentary",
                      "Lightly active",
                      "Moderately active",
                      "Very active",
                      "Extremely active",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="bmi">
                <b>{basics?.bmi?.toFixed(1) ?? "—"}</b>
                <span>
                  <strong>
                    {basics?.bmi == null ? "BMI" : `BMI · ${bmiCategory(basics.bmi)}`}
                  </strong>
                  <small>BMI is a guide, not a complete measure of health.</small>
                </span>
              </div>
            </article>
          </>
        ) : (
          <article className="card basics col-span-full">
            <h2>Complete your setup to see your profile</h2>
            <button className="pill orange-bg mt-6" onClick={openSetup}>
              Set Up&nbsp; →
            </button>
          </article>
        )}
        {about && (
          <article className="card save-panel">
            <div>
              <h2>A plan that grows with you.</h2>
              <p>Recommendations are estimates and are not medical advice.</p>
              {error && (
                <span className="error mt-2 block" role="alert">
                  {error}
                </span>
              )}
            </div>
            <button className="pill orange-bg" onClick={save}>
              Save changes&nbsp; →
            </button>
          </article>
        )}
      </section>
    </>
  );
}
