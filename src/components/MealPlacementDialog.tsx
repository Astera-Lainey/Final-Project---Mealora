import { useEffect, useState } from "react";
import type { Day, Slot } from "../types";
import { days, slots } from "../nutrition";

// "Add to planner" for a saved meal: choose a day and a slot. Escape or a click outside cancels.
export function MealPlacementDialog({
  mealName,
  initialDay,
  confirm,
  cancel,
}: {
  mealName: string;
  initialDay: Day;
  confirm: (day: Day, slot: Slot) => void;
  cancel: () => void;
}) {
  const [day, setDay] = useState<Day>(initialDay);
  const [slot, setSlot] = useState<Slot>("lunch");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      cancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [cancel]);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add to planner" onClick={cancel}>
      <div className="portion-modal confirm-modal" onClick={(e) => e.stopPropagation()}>
        <p className="eyebrow">ADD TO PLANNER</p>
        <h2>Which meal is it?</h2>
        <p className="confirm-message">{mealName}</p>
        <div className="placement-fields">
          <label>
            <span>Day</span>
            <select value={day} onChange={(e) => setDay(e.target.value as Day)} autoFocus>
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Slot</span>
            <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="portion-secondary confirm-actions">
          <button onClick={cancel}>Cancel</button>
          <button className="portion-apply-inline" onClick={() => confirm(day, slot)}>
            Add to planner
          </button>
        </div>
      </div>
    </div>
  );
}
