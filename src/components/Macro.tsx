import { Progress } from "./Progress";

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
  color?: "orange" | "gold";
}) {
  return (
    <div className="macro">
      <span>{name}</span>
      <b>{value}</b>
      <small>{note}</small>
      <Progress value={progress} color={color || "green"} />
    </div>
  );
}
