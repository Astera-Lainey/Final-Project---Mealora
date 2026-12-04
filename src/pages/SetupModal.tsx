import { useState } from "react";
import type { Profile } from "../types";
import { Field } from "../components/Field";
import { ChoiceList } from "../components/ChoiceList";
import { bmiCategory, checkBasics } from "../validation";
import { useProfileStore } from "../store/useProfileStore";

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
    gender: profile?.gender ?? "",
    goal: profile?.goal ?? "",
    activity: profile?.activity ?? "",
  }));
  const [error, setError] = useState("");
  // What to do once the closing animation has finished; null while the modal is open.
  const [afterClose, setAfterClose] = useState<(() => void) | null>(null);
  // The extra arrow stops React from running the action immediately as a state updater.
  const leave = (action: () => void) => setAfterClose((current) => current ?? action);
  const basics = checkBasics(draft);
  const bmi = basics.bmi;
  const heightMetres = Number(draft.height) / 100;
  const waitingForChoice = (step === 3 && !draft.goal) || (step === 4 && !draft.activity);
  const next = () => {
    if (step === 1 && basics.error) {
      setError(basics.error);
      return;
    }
    setError("");
    setStep((x) => Math.min(5, x + 1));
  };
  const finish = () => {
    const completed: Profile = {
      ...draft,
      weight: Number(draft.weight),
      height: Number(draft.height),
      age: Number(draft.age),
    };
    setProfile(completed);
    complete();
  };
  const titles = [
    "Let’s start with you.",
    "A number, not your story.",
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
              <div className="fields two">
                <Field label="Weight">
                  <input
                    type="number"
                    value={draft.weight}
                    onChange={(e) => setDraft({ ...draft, weight: e.target.value })}
                  />
                </Field>
                <Field label="Height">
                  <input
                    type="number"
                    value={draft.height}
                    onChange={(e) => setDraft({ ...draft, height: e.target.value })}
                  />
                </Field>
                <Field label="Age">
                  <input
                    type="number"
                    value={draft.age}
                    onChange={(e) => setDraft({ ...draft, age: e.target.value })}
                  />
                </Field>
                <Field label="Gender">
                  <select
                    value={draft.gender}
                    onChange={(e) => setDraft({ ...draft, gender: e.target.value })}
                  >
                    <option value="">Select...</option>
                    <option>Woman</option>
                    <option>Man</option>
                    <option>Non-binary</option>
                  </select>
                </Field>
              </div>
              <p>These details help estimate your needs. You can edit them anytime.</p>
              {error && <p className="error">{error}</p>}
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
                      {draft.weight} kg ÷ ({heightMetres.toFixed(2)} m × {heightMetres.toFixed(2)}{" "}
                      m)
                    </span>
                  </div>
                )}
              </div>
              <p>
                BMI is a general screening guide, not a diagnosis.
                <br />
                It does not reflect every aspect of your health or body composition.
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
          {step === 5 && (
            <div className="recommendations">
              <p>{draft.goal}</p>
              <div>
                <span />
                <small>DAILY</small>
                <small>WEEKLY</small>
                {[
                  ["Calories", "2,200 kcal", "15,400 kcal"],
                  ["Protein", "150 g", "1,050 g"],
                  ["Carbs", "220 g", "1,540 g"],
                  ["Fat", "80 g", "560 g"],
                ].flatMap((r) => r.map((x) => <span key={x}>{x}</span>))}
              </div>
              <small>Example recommendations · a starting point, not medical advice.</small>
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
