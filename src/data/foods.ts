// The food list comes from the OpenNutrition dataset (https://www.opennutrition.app).
// foods.json is generated: don't edit it by hand. To rebuild it, run: npm run build:foods
import type { Food, FoodCategory } from "../types";
import data from "./foods.json";

export const foods = data as Food[];

const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const foodsById = new Map<string, Food>(foods.map((food) => [food.id, food]));

export const foodsByCategory = Object.fromEntries(
  (["Fruits", "Vegetables", "Proteins", "Carbs", "Dairy", "Fats"] as FoodCategory[]).map(
    (category) => [category, foods.filter((food) => food.category === category)],
  ),
) as Record<FoodCategory, Food[]>;

export const searchIndex = new Map<string, string>(
  foods.map((food) => [food.id, normalizeSearch(food.name)]),
);

export function searchFoods(
  query: string,
  category: FoodCategory | "all" = "all",
): Food[] {
  const normalizedQuery = normalizeSearch(query);
  const source = category === "all" ? foods : (foodsByCategory[category] ?? []);
  if (!normalizedQuery) return [...source];
  return source.filter((food) => {
    const searchableName = searchIndex.get(food.id) ?? normalizeSearch(food.name);
    return searchableName.includes(normalizedQuery);
  });
}
