export type Page =
  | "dashboard"
  | "planner"
  | "explorer"
  | "meals"
  | "statistics"
  | "goals"
  | "profile";
export const FOOD_CATEGORIES = [
  "Fruits",
  "Vegetables",
  "Proteins",
  "Carbs",
  "Dairy",
  "Fats",
] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

// Nutrition values are per 100 g, matching the OpenNutrition dataset.
export type Food = {
  id: string; // OpenNutrition id, e.g. "fd_MJM2sOkBTOdx"
  name: string;
  category: FoodCategory;
  kcal: number;
  protein: number; // grams per 100 g
  carbs: number;
  fat: number;
  servingGrams: number; // default portion size in grams
};
export type Profile = {
  // about the user: starts EMPTY (null)
  name: string; // optional: may be ""
  weight: number; // kg
  height: number; // cm
  age: number;
  gender: string;
  goal: string; // "Lose weight" | "Maintain weight" | "Gain weight"
  activity: string;
};

export type Day = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export type Slot = "breakfast" | "lunch" | "dinner" | "snack";
export type MealSlot = Slot;
export type NutritionTotals = { kcal: number; protein: number; carbs: number; fat: number };
export type PlannedItem = { id: string; day: Day; slot: Slot; foodId: string; grams: number };
export type Ingredient = { foodId: string; grams: number };
export type SavedMeal = { id: string; name: string; ingredients: Ingredient[] };
