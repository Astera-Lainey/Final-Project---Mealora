// The food list comes from the OpenNutrition dataset (https://www.opennutrition.app).
// foods.json is generated: don't edit it by hand. To rebuild it, run: npm run build:foods
import { FOOD_CATEGORIES, type Food, type FoodCategory } from "../types";
import data from "./foods.json";

export const foods = data as Food[];

const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const foodsById = new Map<string, Food>(foods.map((food) => [food.id, food]));

export const foodsByCategory = new Map<FoodCategory, Food[]>(
  FOOD_CATEGORIES.map((category): [FoodCategory, Food[]] => [category, []]),
);

for (const food of foods) {
  const categoryFoods = foodsByCategory.get(food.category);
  if (!categoryFoods) {
    throw new Error(`Unknown food category "${food.category}" in foods.json`);
  }
  categoryFoods.push(food);
}

export function getFoodById(id: string): Food | undefined {
  return foodsById.get(id);
}

export function getFoodsByCategory(category: FoodCategory): Food[] {
  const categoryFoods = foodsByCategory.get(category);
  if (!categoryFoods) {
    throw new Error(`Unknown food category "${category}"`);
  }
  return categoryFoods;
}

export const searchIndex = new Map<string, string>(
  foods.map((food) => [food.id, normalizeSearch(food.name)]),
);

type SearchCategory = FoodCategory | "all";
export type FoodSearchOptions = { query: string; category?: SearchCategory };

const searchIndexes = new Map<SearchCategory, Map<string, Set<string>>>([
  ["all", new Map()],
  ...FOOD_CATEGORIES.map((category): [SearchCategory, Map<string, Set<string>>] => [
    category,
    new Map(),
  ]),
]);

const searchGrams = (value: string) => {
  const size = value.length === 1 ? 1 : 2;
  const grams = new Set<string>();
  for (let index = 0; index <= value.length - size; index++) {
    grams.add(value.slice(index, index + size));
  }
  return grams;
};

function addToSearchIndex(category: SearchCategory, gram: string, foodId: string) {
  const index = searchIndexes.get(category);
  if (!index) throw new Error(`Missing search index for category "${category}"`);
  let matches = index.get(gram);
  if (!matches) {
    matches = new Set();
    index.set(gram, matches);
  }
  matches.add(foodId);
}

for (const food of foods) {
  const normalizedName = searchIndex.get(food.id);
  if (normalizedName === undefined) {
    throw new Error(`Missing normalized search name for food "${food.id}"`);
  }
  for (const gram of searchGrams(normalizedName)) {
    addToSearchIndex("all", gram, food.id);
    addToSearchIndex(food.category, gram, food.id);
  }
}

export function searchFoods(options: FoodSearchOptions): Food[];
export function searchFoods(query: string, category?: SearchCategory): Food[];
export function searchFoods(
  optionsOrQuery: FoodSearchOptions | string,
  legacyCategory: SearchCategory = "all",
): Food[] {
  const query = typeof optionsOrQuery === "string" ? optionsOrQuery : optionsOrQuery.query;
  const category =
    typeof optionsOrQuery === "string" ? legacyCategory : (optionsOrQuery.category ?? "all");
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) {
    return [...(category === "all" ? foods : getFoodsByCategory(category))];
  }

  const index = searchIndexes.get(category);
  if (!index) throw new Error(`Missing search index for category "${category}"`);

  const postings: Set<string>[] = [];
  for (const gram of searchGrams(normalizedQuery)) {
    const matches = index.get(gram);
    if (!matches) return [];
    postings.push(matches);
  }
  postings.sort((a, b) => a.size - b.size);

  const candidates = postings[0];
  if (!candidates) return [];

  const results: Food[] = [];
  for (const foodId of candidates) {
    if (!postings.every((matches) => matches.has(foodId))) continue;
    if (!searchIndex.get(foodId)?.includes(normalizedQuery)) continue;
    const food = getFoodById(foodId);
    if (food) results.push(food);
  }
  return results;
}
