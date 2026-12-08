import type { FocusEventHandler } from "react";

// A number box that can't hold a negative value. The value stays as text, so it can be empty.
export function NumberInput({
  value,
  onChange,
  min,
  max,
  step,
  preserveRawValue = false,
  ariaInvalid,
  ariaDescribedBy,
  onBlur,
}: {
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step?: number | "any";
  preserveRawValue?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  onBlur?: FocusEventHandler<HTMLInputElement>;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min={min} // also stops the arrows from going below the minimum
      max={max}
      step={step}
      value={value}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      onBlur={onBlur}
      // Block the minus sign, and "e" and "+", which number boxes otherwise accept.
      onKeyDown={(e) => ["-", "+", "e", "E"].includes(e.key) && e.preventDefault()}
      // Profile forms retain pasted invalid values so their shared validator can explain them.
      onChange={(e) =>
        onChange(preserveRawValue ? e.target.value : e.target.value.replace("-", ""))
      }
    />
  );
}
