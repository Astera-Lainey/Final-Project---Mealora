import { Progress, type Tone } from "./Progress";

export function Macro({
  name,
  value,
  note,
  progress,
  color,
}: {
  name: string;
  value: string;
  note: string;
  progress: number;
  color: Tone;
}) {
  return (
    <div className="macro">
      <span className={`dot dot-${color}`}>{name}</span>
      <b className={`tone-${color}`}>{value}</b>
      <small>{note}</small>
      <Progress value={progress} color={color} />
    </div>
  );
}
