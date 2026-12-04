import { useState } from "react";
import type { Profile as UserProfile } from "../types";
import { Header } from "../components/layout/Header";
import { Field } from "../components/Field";
import { bmiCategory, checkBasics, limits } from "../validation";
import { useProfileStore } from "../store/useProfileStore";

export function Profile({ openSetup, onSaved }: { openSetup: () => void; onSaved: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const setProfile = useProfileStore((s) => s.setProfile);
  // Numbers stay as text while editing, so a cleared box stays empty instead of becoming 0.
  const [about, setAbout] = useState(
    () =>
      profile && {
        ...profile,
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
        weight: Number(about.weight),
        height: Number(about.height),
        age: Number(about.age),
      });
    }
    onSaved();
  };
  return (
    <>
      <Header
        eyebrow="PROFILE"
        title="Made for you."
        subtitle="Your goals and your rhythm."
        onProfile={() => {}}
      />
      <section className="profile-layout">
        {about ? (
          <>
            <article className="card basics">
              <h2>The basics, beautifully you.</h2>
              <p>Keep your profile up to date for recommendations that fit.</p>
              <div className="fields">
                <Field label="Full name">
                  <input value={about.name} onChange={(e) => update("name", e.target.value)} />
                </Field>
              </div>
              <div className="fields four">
                <Field label="Weight">
                  <input
                    type="number"
                    min={limits.weight.min}
                    max={limits.weight.max}
                    value={about.weight}
                    onChange={(e) => update("weight", e.target.value)}
                  />
                </Field>
                <Field label="Height">
                  <input
                    type="number"
                    min={limits.height.min}
                    max={limits.height.max}
                    value={about.height}
                    onChange={(e) => update("height", e.target.value)}
                  />
                </Field>
                <Field label="Age">
                  <input
                    type="number"
                    min={limits.age.min}
                    max={limits.age.max}
                    value={about.age}
                    onChange={(e) => update("age", e.target.value)}
                  />
                </Field>
                <Field label="Gender">
                  <select value={about.gender} onChange={(e) => update("gender", e.target.value)}>
                    <option>Woman</option>
                    <option>Man</option>
                    <option>Non-binary</option>
                  </select>
                </Field>
              </div>
            </article>
            <article className="card balance-card min-[1101px]:row-span-2">
              <h2>Your daily balance</h2>
              <div className="balance-table">
                <span />
                <small>DAILY</small>
                <small>WEEKLY</small>
                {[
                  ["Calories", "2,200 kcal", "15,400 kcal"],
                  ["Protein", "150 g", "1,050 g"],
                  ["Carbs", "220 g", "1,540 g"],
                  ["Fat", "80 g", "560 g"],
                ].flatMap((r) =>
                  r.map((x, i) => (i ? <span key={x}>{x}</span> : <b key={x}>{x}</b>)),
                )}
              </div>
              <small>A starting point, not a strict rule.</small>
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
