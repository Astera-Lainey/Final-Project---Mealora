export type Page = "dashboard" | "planner" | "explorer" | "statistics" | "profile";
export type Meal = {
  name: string;
  kcal: number;
  image: string;
  protein?: number;
  quantity?: number;
};
export type FoodCategory = "Fruits" | "Vegetables" | "Proteins" | "Carbs" | "Dairy" | "Fats";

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
  image?: string; // optional: the dataset has no images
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
export type PlannedItem = { id: string; day: Day; slot: Slot; foodId: string; grams: number };
export type Ingredient = { foodId: string; grams: number };
export type SavedMeal = { id: string; name: string; ingredients: Ingredient[] };
