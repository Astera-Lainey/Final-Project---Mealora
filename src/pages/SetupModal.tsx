import { useState } from "react";
import type { Profile } from "../types";
import { Field } from "../components/Field";
import { NumberInput } from "../components/NumberInput";
import { ChoiceList } from "../components/ChoiceList";
import { bmiCategory, bmiRanges, checkBasics, genders, limits, NAME_LIMIT } from "../validation";
import { useProfileStore } from "../store/useProfileStore";
import { calculateTargets, targetRows } from "../nutrition";

export function SetupModal({ close, complete }: { close: () => void; complete: () => void }) {
  const profile = useProfileStore((s) => s.profile);
  const setProfile = useProfileStore((s) => s.setProfile);
  const [step, setStep] = useState(1);
  // Numbers stay as text while typing, so an empty box stays empty instead of becoming 0.
  const [draft, setDraft] = useState(() => ({
    name: profile?.name ?? "",
    weight: profile ? String(profile.weight) : "",
    height: profile ? String(profile.height) : "",
    age: profile ? String(profile.age) : "",
    // A saved gender that is no longer offered counts as not chosen.
    gender: profile && genders.includes(profile.gender) ? profile.gender : "",
    goal: profile?.goal ?? "",
    activity: profile?.activity ?? "",
  }));
  const [basicsAttempted, setBasicsAttempted] = useState(false);
  // What to do once the closing animation has finished; null while the modal is open.
  const [afterClose, setAfterClose] = useState<(() => void) | null>(null);
  // The extra arrow stops React from running the action immediately as a state updater.
  const leave = (action: () => void) => setAfterClose((current) => current ?? action);
  const basics = checkBasics(draft);
  const bmi = basics.bmi;
  const targets = basics.valid
    ? calculateTargets({
        ...draft,
        weight: Number(draft.weight),
        height: Number(draft.height),
        age: Number(draft.age),
      })
    : null;
  const waitingForChoice = (step === 3 && !draft.goal) || (step === 4 && !draft.activity);
  const next = () => {
    if (step === 1 && !basics.valid) {
      setBasicsAttempted(true);
      return;
    }
    setBasicsAttempted(false);
    setStep((x) => Math.min(5, x + 1));
  };
  const finish = () => {
    const finalBasics = checkBasics(draft);
    if (!finalBasics.valid) {
      setStep(1);
      setBasicsAttempted(true);
      setAfterClose(null);
      return;
    }
    if (!draft.goal) {
      setStep(3);
      setAfterClose(null);
      return;
    }
    if (!draft.activity) {
      setStep(4);
      setAfterClose(null);
      return;
    }
    const completed: Profile = {
      ...draft,
      name: draft.name.trim(),
      weight: Number(draft.weight),
      height: Number(draft.height),
      age: Number(draft.age),
    };
    setProfile(completed);
    complete();
  };
  const titles = [
    "Let’s start with you.",
    "Your body mass index.",
    "What feels right for you?",
    "Find your everyday rhythm.",
    "Your daily balance, found.",
  ];
  return (
    <div
      className={`modal-backdrop unfold ${afterClose ? "out" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Goal setup"
      onAnimationEnd={(e) => {
        if (e.animationName === "unfold-out") afterClose?.();
      }}
    >
      <div className="setup-modal">
        <div className="modal-top">
          <p className="eyebrow">A LITTLE ABOUT YOU</p>
          <button onClick={() => leave(close)}>×</button>
        </div>
        <div className="steps">
          {[1, 2, 3, 4, 5].map((x) => (
            <i className={x <= step ? "active" : ""} key={x} />
          ))}
        </div>
        <p className="eyebrow">STEP {step} OF 5</p>
        <h2>{titles[step - 1]}</h2>
        <div className="step-content">
          {step === 1 && (
            <>
              <div className="fields mb-3.5">
                <Field label="Name (optional)">
                  <input
                    value={draft.name}
                    maxLength={NAME_LIMIT}
                    autoComplete="name"
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                </Field>
              </div>
              <div className="fields two">
                <Field label="Weight (kg)">
                  <NumberInput
                    {...limits.weight}
                    preserveRawValue
                    ariaInvalid={basicsAttempted && !!basics.errors.weight}
                    ariaDescribedBy={
                      basicsAttempted && basics.errors.weight ? "setup-weight-error" : undefined
                    }
                    value={draft.weight}
                    onChange={(weight) => setDraft({ ...draft, weight })}
                  />
                  {basicsAttempted && basics.errors.weight && (
                    <small id="setup-weight-error" className="error" role="alert">
                      {basics.errors.weight}
                    </small>
                  )}
                </Field>
                <Field label="Height (cm)">
                  <NumberInput
                    {...limits.height}
                    preserveRawValue
                    ariaInvalid={basicsAttempted && !!basics.errors.height}
                    ariaDescribedBy={
                      basicsAttempted && basics.errors.height ? "setup-height-error" : undefined
                    }
                    value={draft.height}
                    onChange={(height) => setDraft({ ...draft, height })}
                  />
                  {basicsAttempted && basics.errors.height && (
                    <small id="setup-height-error" className="error" role="alert">
                      {basics.errors.height}
                    </small>
                  )}
                </Field>
                <Field label="Age">
                  <NumberInput
                    {...limits.age}
                    step={1}
                    preserveRawValue
                    ariaInvalid={basicsAttempted && !!basics.errors.age}
                    ariaDescribedBy={
                      basicsAttempted && basics.errors.age ? "setup-age-error" : undefined
                    }
                    value={draft.age}
                    onChange={(age) => setDraft({ ...draft, age })}
                  />
                  {basicsAttempted && basics.errors.age && (
                    <small id="setup-age-error" className="error" role="alert">
                      {basics.errors.age}
                    </small>
                  )}
                </Field>
                <Field label="Gender">
                  <select
                    value={draft.gender}
                    aria-invalid={basicsAttempted && !!basics.errors.gender}
                    aria-describedby={
                      basicsAttempted && basics.errors.gender ? "setup-gender-error" : undefined
                    }
                    onChange={(e) => setDraft({ ...draft, gender: e.target.value })}
                  >
                    <option value="">Select...</option>
                    {genders.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {basicsAttempted && basics.errors.gender && (
                    <small id="setup-gender-error" className="error" role="alert">
                      {basics.errors.gender}
                    </small>
                  )}
                </Field>
              </div>
              <p>These details help estimate your needs. You can edit them anytime.</p>
              {basicsAttempted && !basics.valid && (
                <p className="error" role="alert">
                  {basics.error}
                </p>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <div className="bmi-result">
                <b>{bmi === null ? "—" : bmi.toFixed(1)}</b>
                {bmi !== null && (
                  <div>
                    <strong>{bmiCategory(bmi)}</strong>
                    <span>
                      This is your BMI, worked out from your weight ({draft.weight} kg) and height (
                      {draft.height} cm).
                    </span>
                  </div>
                )}
              </div>
              <ul className="mt-5 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                {bmiRanges.map((r) => {
                  const yours = bmi !== null && r.label === bmiCategory(bmi);
                  return (
                    <li
                      className={`rounded-2xl px-2 py-3 text-lg ${yours ? "bg-forest text-on-dark" : "bg-sidebar text-text"}`}
                      aria-current={yours || undefined}
                      key={r.name}
                    >
                      <b className="block">{r.name}</b>
                      {r.range}
                    </li>
                  );
                })}
              </ul>
              <p>
                BMI is only a rough guide for adults, not a diagnosis. It can't tell muscle from
                fat, for example.
              </p>
            </>
          )}
          {step === 3 && (
            <ChoiceList
              choices={["Lose weight", "Maintain weight", "Gain weight"]}
              selected={draft.goal}
              onSelect={(goal) => setDraft({ ...draft, goal })}
            />
          )}
          {step === 4 && (
            <ChoiceList
              choices={[
                "Sedentary",
                "Lightly active",
                "Moderately active",
                "Very active",
                "Extremely active",
              ]}
              selected={draft.activity}
              onSelect={(activity) => setDraft({ ...draft, activity })}
            />
          )}
          {step === 5 && targets && (
            <div className="recommendations">
              <p>{draft.goal}</p>
              <div>
                <span />
                <small>DAILY</small>
                <small>WEEKLY</small>
                {targetRows(targets).flatMap((row) => {
                  const tone = row[0].toLowerCase();
                  return row.map((x, i) => (
                    <span
                      className={`tone-${tone} ${i ? "" : `dot dot-${tone}`}`}
                      key={`${row[0]} ${i}`}
                    >
                      {x}
                    </span>
                  ));
                })}
              </div>
              <small>
                Estimated from your details, activity level and goal (Mifflin-St Jeor equation). A
                starting point, not medical advice.
              </small>
            </div>
          )}
        </div>
        <div className="modal-actions">
          {step > 1 ? <button onClick={() => setStep((x) => x - 1)}>← Back</button> : <span />}
          <button
            className="next"
            onClick={step === 5 ? () => leave(finish) : next}
            disabled={waitingForChoice}
          >
            {step === 5 ? "Make it mine  →" : "Continue  →"}
          </button>
        </div>
      </div>
    </div>
  );
}
