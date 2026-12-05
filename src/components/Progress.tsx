export type Tone = "calories" | "protein" | "carbs" | "fat";

export function Progress({ value, color = "calories" }: { value: number; color?: Tone }) {
  return (
    <div className="progress">
      <i className={color} style={{ width: `${value}%` }} />
    </div>
  );
}
