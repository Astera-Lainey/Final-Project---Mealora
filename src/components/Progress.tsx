export function Progress({
  value,
  color = "green",
}: {
  value: number;
  color?: "green" | "orange" | "gold";
}) {
  return (
    <div className="progress">
      <i className={color} style={{ width: `${value}%` }} />
    </div>
  );
}
