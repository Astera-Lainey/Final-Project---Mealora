// A number box that can't hold a negative value. The value stays as text, so it can be empty.
export function NumberInput({
  value,
  onChange,
  min,
  max,
}: {
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min={min} // also stops the arrows from going below the minimum
      max={max}
      value={value}
      // Block the minus sign, and "e" and "+", which number boxes otherwise accept.
      onKeyDown={(e) => ["-", "+", "e", "E"].includes(e.key) && e.preventDefault()}
      // Pasted or dropped text skips onKeyDown, so remove any minus sign here too.
      onChange={(e) => onChange(e.target.value.replace("-", ""))}
    />
  );
}
