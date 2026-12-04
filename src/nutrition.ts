// Calculations shared by the Planner, Dashboard, Statistics and Explorer.
import { foods } from "./data/foods";
import type { Day, Ingredient, PlannedItem, Slot } from "./types";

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

// Placeholder targets until they are calculated from the profile.
export const dailyTargets = { kcal: 2200, protein: 150, carbs: 220, fat: 80 };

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

export const percent = (value: number, target: number) =>
  Math.min(100, Math.round((value / target) * 100));

export const format = (value: number) => Math.round(value).toLocaleString("en-US");
