import type { Tone } from "./Progress";

export function Metric({ value, label, tone }: { value: string; label: string; tone: Tone }) {
  return (
    <div>
      <b className={`tone-${tone}`}>{value}</b>
      <span className={`dot dot-${tone}`}>{label}</span>
    </div>
  );
}
