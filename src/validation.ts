// Checks shared by the setup wizard and the Profile page, so both accept the same values.
export const limits = {
  weight: { min: 30, max: 300 }, // kg
  height: { min: 100, max: 250 }, // cm
  age: { min: 16, max: 100 },
};

export const genders = ["Woman", "Man"];

// Long enough for a full name, short enough to fit in the sidebar and greeting.
export const NAME_LIMIT = 40;

const isBetween = (value: string, { min, max }: { min: number; max: number }) =>
  value.trim() !== "" && Number(value) >= min && Number(value) <= max;

const range = ({ min, max }: { min: number; max: number }) => `${min}–${max}`;

// Standard adult (WHO) categories, lowest first. `below` is where the next one starts.
export const bmiRanges = [
  { name: "Below", range: "Under 18.5", label: "Below the standard range", below: 18.5 },
  { name: "Standard", range: "18.5 – 24.9", label: "Within the standard range", below: 25 },
  { name: "Overweight", range: "25 – 29.9", label: "In the overweight range", below: 30 },
  { name: "Obesity", range: "30 or more", label: "In the obesity range", below: Infinity },
];

// Uses the one-decimal value shown on screen, so the number and its label never disagree.
export function bmiCategory(bmi: number) {
  const shown = Number(bmi.toFixed(1));
  return bmiRanges.find((r) => shown < r.below)!.label;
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
    weightValid &&
    heightValid &&
    isBetween(values.age, limits.age) &&
    genders.includes(values.gender);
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
