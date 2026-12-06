// Calculations shared by the Planner, Dashboard, Statistics and Explorer.
import { foodsById } from "./data/foods";
import type {
  Day,
  Food,
  Ingredient,
  MealSlot,
  NutritionTotals,
  PlannedItem,
  Profile,
  Slot,
} from "./types";

export const days: { id: Day; name: string }[] = [
  { id: "Mon", name: "Monday" },
  { id: "Tue", name: "Tuesday" },
  { id: "Wed", name: "Wednesday" },
  { id: "Thu", name: "Thursday" },
  { id: "Fri", name: "Friday" },
  { id: "Sat", name: "Saturday" },
  { id: "Sun", name: "Sunday" },
];

export const slots: { id: Slot; label: string }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snacks" },
];

// getDay() counts from Sunday (0) to Saturday (6), so this list starts on Sunday.
const weekdays: Day[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const today: Day = weekdays[new Date().getDay()];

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

export const findFood = (id: string) => foodsById.get(id);

export function calcItemNutrition(
  item: PlannedItem,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  const food = index.get(item.foodId);
  if (!food) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const scale = item.grams / 100;
  return {
    kcal: food.kcal * scale,
    protein: food.protein * scale,
    carbs: food.carbs * scale,
    fat: food.fat * scale,
  };
}

function sumNutrition(entries: PlannedItem[], index: Map<string, Food>): NutritionTotals {
  const sum: NutritionTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const item of entries) {
    const itemNutrition = calcItemNutrition(item, index);
    sum.kcal += itemNutrition.kcal;
    sum.protein += itemNutrition.protein;
    sum.carbs += itemNutrition.carbs;
    sum.fat += itemNutrition.fat;
  }
  return sum;
}

export function calcSlotNutrition(
  items: PlannedItem[],
  day: Day,
  slot: MealSlot,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  return sumNutrition(items.filter((item) => item.day === day && item.slot === slot), index);
}

export function calcDayNutrition(
  items: PlannedItem[],
  day: Day,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  return sumNutrition(items.filter((item) => item.day === day), index);
}

export function calcWeekNutrition(
  items: PlannedItem[],
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  return sumNutrition(items, index);
}

export type MacroShares = { protein: number; carbs: number; fat: number };

export function calcMacroShares(nutrition: NutritionTotals): MacroShares {
  const protein = nutrition.protein * 4;
  const carbs = nutrition.carbs * 4;
  const fat = nutrition.fat * 9;
  const total = protein + carbs + fat;
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return {
    protein: (protein / total) * 100,
    carbs: (carbs / total) * 100,
    fat: (fat / total) * 100,
  };
}

export function getGoalStatus(
  actual: number,
  target: number,
  tolerance = 0.1,
): "under" | "on-track" | "exceeded" {
  if (!(target > 0) || !Number.isFinite(actual) || !Number.isFinite(target)) return "under";
  if (actual < target * (1 - tolerance)) return "under";
  if (actual > target * (1 + tolerance)) return "exceeded";
  return "on-track";
}

const slotCache = new WeakMap<PlannedItem[], Map<string, NutritionTotals>>();
const dayCache = new WeakMap<PlannedItem[], Map<string, NutritionTotals>>();
const weekCache = new WeakMap<PlannedItem[], NutritionTotals>();
const itemCache = new WeakMap<PlannedItem, NutritionTotals>();

export function selectItemNutrition(item: PlannedItem): NutritionTotals {
  const cached = itemCache.get(item);
  if (cached) return cached;
  const result = calcItemNutrition(item);
  itemCache.set(item, result);
  return result;
}

export function selectSlotNutrition(
  items: PlannedItem[],
  day: Day,
  slot: MealSlot,
): NutritionTotals {
  let cache = slotCache.get(items);
  if (!cache) {
    cache = new Map();
    slotCache.set(items, cache);
  }
  const key = `${day}-${slot}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const result = calcSlotNutrition(items, day, slot);
  cache.set(key, result);
  return result;
}

export function selectDayNutrition(items: PlannedItem[], day: Day): NutritionTotals {
  let cache = dayCache.get(items);
  if (!cache) {
    cache = new Map();
    dayCache.set(items, cache);
  }
  const cached = cache.get(day);
  if (cached) return cached;
  const result = calcDayNutrition(items, day);
  cache.set(day, result);
  return result;
}

export function selectWeekNutrition(items: PlannedItem[]): NutritionTotals {
  const cached = weekCache.get(items);
  if (cached) return cached;
  const result = calcWeekNutrition(items);
  weekCache.set(items, result);
  return result;
}

// "Apple × 2" when the grams are exactly two or more servings, otherwise just "Apple".
export function foodLabel(food: Food, grams: number) {
  const servings = grams / food.servingGrams;
  const count = Math.round(servings);
  // A tiny difference is allowed, because computers add decimals slightly inexactly.
  const exact = Math.abs(servings - count) < 1e-6;
  return exact && count > 1 ? `${food.name} × ${count}` : food.name;
}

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
// calculate the percentage of a target that has been met, capped at 100%.
export const percent = (value: number, target: number | undefined) =>
  target ? Math.min(100, Math.round((value / target) * 100)) : 0;

// rounds a number and adds thousands separators ie 1650.4 -> 1,650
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
