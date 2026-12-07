// Checks shared by the setup wizard and the Profile page, so both accept the same values.
export const limits = {
  weight: { min: 30, max: 300 }, // kg
  height: { min: 100, max: 250 }, // cm
  age: { min: 16, max: 100 },
};

export const genders = ["Woman", "Man"];

// Long enough for a full name, short enough to fit in the sidebar and greeting.
export const NAME_LIMIT = 40;

const decimalNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

const parseNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!decimalNumber.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const isBetween = (value: string, { min, max }: { min: number; max: number }) => {
  const parsed = parseNumber(value);
  return parsed !== null && parsed >= min && parsed <= max;
};

const range = ({ min, max }: { min: number; max: number }) => `${min}–${max}`;

function rangeError(
  value: string,
  limits: { min: number; max: number },
  label: string,
  unit = "",
  integer = false,
): string {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required.`;
  const parsed = parseNumber(trimmed);
  if (parsed === null) return `${label} must be a valid number.`;
  if (integer && !Number.isInteger(parsed)) return `${label} must be a whole number.`;
  if (parsed < limits.min) return `${label} must be at least ${limits.min}${unit}.`;
  if (parsed > limits.max) return `${label} must be no more than ${limits.max}${unit}.`;
  return "";
}

// Standard adult (WHO) categories, lowest first. `below` is where the next one starts.
export const bmiRanges = [
  { name: "Below", range: "Under 18.5", label: "Below the standard range", below: 18.5 },
  { name: "Standard", range: "18.5 – 24.9", label: "Within the standard range", below: 25 },
  { name: "Overweight", range: "25 – 29.9", label: "In the overweight range", below: 30 },
  { name: "Obesity", range: "30 or more", label: "In the obesity range", below: Infinity },
];

// Compare the unrounded BMI so values near a threshold get their correct category.
export function bmiCategory(bmi: number) {
  return bmiRanges.find((r) => bmi < r.below)!.label;
}

// Values are the text typed into the form, so an empty box is invalid rather than 0.
export function checkBasics(values: {
  weight: string;
  height: string;
  age: string;
  gender: string;
}) {
  const errors = {
    weight: rangeError(values.weight, limits.weight, "Weight", " kg"),
    height: rangeError(values.height, limits.height, "Height", " cm"),
    age: rangeError(values.age, limits.age, "Age", "", true),
    gender: genders.includes(values.gender) ? "" : "Choose a gender.",
  };
  const messages = Object.values(errors).filter(Boolean);
  const valid = messages.length === 0;
  const weightValid = errors.weight === "";
  const heightValid = errors.height === "";
  return {
    valid,
    errors,
    error: messages.join(" "),
    bmi:
      weightValid && heightValid
        ? Number(values.weight) / (Number(values.height) / 100) ** 2
        : null,
  };
}

// Limits for goals the user types in themselves on the Profile page (daily amounts).
export const goalLimits = {
  kcal: { min: 800, max: 6000 },
  protein: { min: 0, max: 500 }, // grams
  carbs: { min: 0, max: 1000 },
  fat: { min: 0, max: 500 },
};

// The text typed into the four goal boxes -> numbers, or an error message.
export function checkTargets(values: Record<keyof typeof goalLimits, string>) {
  const keys = Object.keys(goalLimits) as (keyof typeof goalLimits)[];
  const valid = keys.every((key) => isBetween(values[key], goalLimits[key]));
  return {
    error: valid
      ? ""
      : `Please enter calories of ${range(goalLimits.kcal)}, protein of ${range(goalLimits.protein)} g, carbs of ${range(goalLimits.carbs)} g and fat of ${range(goalLimits.fat)} g.`,
    targets: valid
      ? {
          kcal: Math.round(Number(values.kcal)),
          protein: Math.round(Number(values.protein)),
          carbs: Math.round(Number(values.carbs)),
          fat: Math.round(Number(values.fat)),
        }
      : null,
  };
}
