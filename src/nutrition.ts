// Calculations shared by the Planner, Dashboard, Statistics and Explorer.
import { foods } from "./data/foods";
import type { Day, Ingredient, PlannedItem, Profile, Slot } from "./types";

export const days: { id: Day; name: string; date: number }[] = [
  { id: "Mon", name: "Monday", date: 16 },
  { id: "Tue", name: "Tuesday", date: 17 },
  { id: "Wed", name: "Wednesday", date: 18 },
  { id: "Thu", name: "Thursday", date: 19 },
  { id: "Fri", name: "Friday", date: 20 },
  { id: "Sat", name: "Saturday", date: 21 },
  { id: "Sun", name: "Sunday", date: 22 },
];

export const slots: { id: Slot; label: string }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snacks" },
];

// The app still shows a fixed week, with Monday as "today".
export const today: Day = "Mon";

export type Targets = { kcal: number; protein: number; carbs: number; fat: number };

// Multipliers for energy used at rest.
const activityFactors: Record<string, number> = {
  Sedentary: 1.2,
  "Lightly active": 1.375,
  "Moderately active": 1.55,
  "Very active": 1.725,
  "Extremely active": 1.9,
};
const goalAdjustments: Record<string, number> = {
  "Lose weight": -500,
  "Maintain weight": 0,
  "Gain weight": 300,
};
// Mifflin-St Jeor constant, and the lowest daily calories we will ever suggest.
const genderValues: Record<string, { constant: number; minimum: number }> = {
  Woman: { constant: -161, minimum: 1200 },
  Man: { constant: 5, minimum: 1500 },
};

// An estimate of daily needs. Returns null if a choice is missing or no longer offered.
export function calculateTargets(profile: Profile): Targets | null {
  const gender = genderValues[profile.gender];
  const factor = activityFactors[profile.activity];
  const adjustment = goalAdjustments[profile.goal];
  if (!gender || !factor || adjustment === undefined) return null;
  const atRest = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + gender.constant;
  const kcal = Math.round(Math.max(gender.minimum, atRest * factor + adjustment) / 10) * 10;
  // 1.6 g of protein per kg, but never more than 35% of calories, so carbs always have room.
  const protein = Math.round(Math.min(1.6 * profile.weight, (kcal * 0.35) / 4));
  const fat = Math.round((kcal * 0.3) / 9); // 30% of calories
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4); // the rest
  return { kcal, protein, carbs, fat };
}

export const findFood = (id: string) => foods.find((food) => food.id === id);

// Food values are per 100 g, so each one is scaled by grams / 100.
export function totals(ingredients: Ingredient[]) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const { foodId, grams } of ingredients) {
    const food = findFood(foodId);
    if (!food) continue;
    sum.kcal += (food.kcal * grams) / 100;
    sum.protein += (food.protein * grams) / 100;
    sum.carbs += (food.carbs * grams) / 100;
    sum.fat += (food.fat * grams) / 100;
  }
  return sum;
}

// A meal is a filled day and slot, however many foods are in it.
export const countMeals = (items: PlannedItem[]) =>
  new Set(items.map((item) => `${item.day} ${item.slot}`)).size;

// 0 when there is no target to compare with.
export const percent = (value: number, target: number | undefined) =>
  target ? Math.min(100, Math.round((value / target) * 100)) : 0;

export const format = (value: number) => Math.round(value).toLocaleString("en-US");

// Rows of the daily and weekly table in the setup wizard and on the Profile page.
export const targetRows = ({ kcal, protein, carbs, fat }: Targets) =>
  (
    [
      ["Calories", kcal, "kcal"],
      ["Protein", protein, "g"],
      ["Carbs", carbs, "g"],
      ["Fat", fat, "g"],
    ] as const
  ).map(([label, daily, unit]) => [
    label,
    `${format(daily)} ${unit}`,
    `${format(daily * days.length)} ${unit}`,
  ]);
