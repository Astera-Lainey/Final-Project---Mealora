// Checks shared by the setup wizard and the Profile page, so both accept the same values.
export const limits = {
  weight: { min: 30, max: 300 }, // kg
  height: { min: 100, max: 250 }, // cm
  age: { min: 16, max: 100 },
};

const isBetween = (value: string, { min, max }: { min: number; max: number }) =>
  value.trim() !== "" && Number(value) >= min && Number(value) <= max;

const range = ({ min, max }: { min: number; max: number }) => `${min}–${max}`;

// Standard adult (WHO) categories. Uses the one-decimal value shown on screen,
// so the number and its label never disagree at a boundary.
export function bmiCategory(bmi: number) {
  const shown = Number(bmi.toFixed(1));
  if (shown < 18.5) return "Below the standard range";
  if (shown < 25) return "Within the standard range";
  if (shown < 30) return "In the overweight range";
  return "In the obesity range";
}

// Values are the text typed into the form, so an empty box is invalid rather than 0.
export function checkBasics(values: {
  weight: string;
  height: string;
  age: string;
  gender: string;
}) {
  const weightValid = isBetween(values.weight, limits.weight);
  const heightValid = isBetween(values.height, limits.height);
  const valid =
    weightValid && heightValid && isBetween(values.age, limits.age) && values.gender !== "";
  return {
    error: valid
      ? ""
      : `Please enter a weight of ${range(limits.weight)} kg, a height of ${range(limits.height)} cm, an age of ${range(limits.age)}, and choose a gender.`,
    bmi:
      weightValid && heightValid
        ? Number(values.weight) / (Number(values.height) / 100) ** 2
        : null,
  };
}
