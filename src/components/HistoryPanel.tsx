import { usePlanStore } from "../store/usePlanStore";

// The planner's history (F17): every change with a label, newest first. Click one to jump there.
//
// It reads `past`, `label` and `future` from the plan store, so it re-renders after every change.
// jumpTo is ONE step: nothing is thrown away, so you can jump back again or redo afterwards.
export function HistoryPanel({ close }: { close: () => void }) {
  const past = usePlanStore((s) => s.past);
  const label = usePlanStore((s) => s.label);
  const future = usePlanStore((s) => s.future);
  const jumpTo = usePlanStore((s) => s.jumpTo);

  // The whole history in time order (the future is stored with the next redo LAST, so it is reversed).
  const timeline = [...past.map((e) => e.label), label, ...[...future].reverse().map((e) => e.label)];
  const current = past.length; // where "now" is in that list

  return (
    <section className="history-panel card" aria-label="History">
      <div className="history-heading">
        <h2>History</h2>
        <button onClick={close} aria-label="Hide history">
          ×
        </button>
      </div>
      <ol>
        {/* Newest first. Points after "now" are undone changes that can still be redone. */}
        {timeline
          .map((text, index) => ({ text, index }))
          .reverse()
          .map(({ text, index }) => (
            <li key={index}>
              <button
                className={`${index === current ? "current" : ""} ${index > current ? "undone" : ""}`}
                aria-current={index === current ? "step" : undefined}
                onClick={() => jumpTo(index)}
              >
                {text}
                {index === current && <small>now</small>}
              </button>
            </li>
          ))}
      </ol>
    </section>
  );
}
