// Calculations shared by the Planner, Dashboard, Statistics and Explorer.
import { foodsById, getFoodById } from "./data/foods";
import { limits } from "./validation";
import type {
  Day,
  Food,
  Ingredient,
  MealSlot,
  NutritionTotals,
  PlannedItem,
  Profile,
  SavedMeal,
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
export const GOAL_TOLERANCE = 0.1;
export type GoalStatus = "under" | "on-track" | "exceeded";
export type NutritionGoalStatus = Record<keyof NutritionTotals, GoalStatus>;

// Multipliers for energy used at rest.
const activityFactors: Record<string, number> = {
  Sedentary: 1.2,
  "Lightly active": 1.375,
  "Moderately active": 1.55,
  "Very active": 1.725,
  "Extremely active": 1.9,
};
// Calories added to or taken from a day's needs for each goal (shown on the Goals page too).
export const goalAdjustments: Record<string, number> = {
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
  const validMeasurements =
    Number.isFinite(profile.weight) &&
    profile.weight >= limits.weight.min &&
    profile.weight <= limits.weight.max &&
    Number.isFinite(profile.height) &&
    profile.height >= limits.height.min &&
    profile.height <= limits.height.max &&
    Number.isInteger(profile.age) &&
    profile.age >= limits.age.min &&
    profile.age <= limits.age.max;
  if (!validMeasurements || !gender || factor === undefined || adjustment === undefined)
    return null;
  const atRest = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + gender.constant;
  const kcal = Math.round(Math.max(gender.minimum, atRest * factor + adjustment) / 10) * 10;
  // 1.6 g of protein per kg, but never more than 35% of calories, so carbs always have room.
  const protein = Math.round(Math.min(1.6 * profile.weight, (kcal * 0.35) / 4));
  const fat = Math.round((kcal * 0.3) / 9); // 30% of calories
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4); // the rest
  return { kcal, protein, carbs, fat };
}

export const findFood = getFoodById;

export function calcItemNutrition(
  item: PlannedItem,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  return calcIngredientNutrition(item, index);
}

export function calcIngredientNutrition(
  ingredient: Ingredient,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  const food = index.get(ingredient.foodId);
  if (!food) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const scale = ingredient.grams / 100;
  return {
    kcal: food.kcal * scale,
    protein: food.protein * scale,
    carbs: food.carbs * scale,
    fat: food.fat * scale,
  };
}

function sumIngredientNutrition(
  ingredients: Ingredient[],
  index: Map<string, Food>,
): NutritionTotals {
  const sum: NutritionTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const ingredient of ingredients) {
    const nutrition = calcIngredientNutrition(ingredient, index);
    sum.kcal += nutrition.kcal;
    sum.protein += nutrition.protein;
    sum.carbs += nutrition.carbs;
    sum.fat += nutrition.fat;
  }
  return sum;
}

export function calcMealNutrition(
  meal: SavedMeal,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  return sumIngredientNutrition(meal.ingredients, index);
}

export const calcSavedMealNutrition = calcMealNutrition;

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
  return sumNutrition(
    items.filter((item) => item.day === day && item.slot === slot),
    index,
  );
}

export function calcDayNutrition(
  items: PlannedItem[],
  day: Day,
  index: Map<string, Food> = foodsById,
): NutritionTotals {
  return sumNutrition(
    items.filter((item) => item.day === day),
    index,
  );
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
  tolerance = GOAL_TOLERANCE,
): GoalStatus {
  if (!(target > 0) || !Number.isFinite(actual) || !Number.isFinite(target)) return "under";
  if (actual < target * (1 - tolerance)) return "under";
  if (actual > target * (1 + tolerance)) return "exceeded";
  return "on-track";
}

export function getNutritionGoalStatus(
  actual: NutritionTotals,
  target: Targets,
  tolerance = GOAL_TOLERANCE,
): NutritionGoalStatus {
  return {
    kcal: getGoalStatus(actual.kcal, target.kcal, tolerance),
    protein: getGoalStatus(actual.protein, target.protein, tolerance),
    carbs: getGoalStatus(actual.carbs, target.carbs, tolerance),
    fat: getGoalStatus(actual.fat, target.fat, tolerance),
  };
}

export function goalStatusLabel(status: GoalStatus): string {
  return status === "on-track" ? "on track" : status;
}

export function scaleTargets(targets: Targets, multiplier: number): Targets {
  return {
    kcal: targets.kcal * multiplier,
    protein: targets.protein * multiplier,
    carbs: targets.carbs * multiplier,
    fat: targets.fat * multiplier,
  };
}

const scaledTargetsCache = new WeakMap<Targets, Map<number, Targets>>();

export function selectScaledTargets(targets: Targets, multiplier: number): Targets {
  let multipliers = scaledTargetsCache.get(targets);
  if (!multipliers) {
    multipliers = new Map();
    scaledTargetsCache.set(targets, multipliers);
  }
  const cached = multipliers.get(multiplier);
  if (cached) return cached;
  const result = scaleTargets(targets, multiplier);
  multipliers.set(multiplier, result);
  return result;
}

const slotKey = (day: Day, slot: MealSlot) => `${day}-${slot}`;

type PlanGroups = {
  byDay: Map<Day, PlannedItem[]>;
  bySlot: Map<string, PlannedItem[]>;
};

const planGroupsCache = new WeakMap<PlannedItem[], PlanGroups>();

function groupPlanItems(items: PlannedItem[]): PlanGroups {
  const cached = planGroupsCache.get(items);
  if (cached) return cached;

  const byDay = new Map<Day, PlannedItem[]>(days.map(({ id }) => [id, []]));
  const bySlot = new Map<string, PlannedItem[]>();
  for (const day of days) {
    for (const slot of slots) {
      bySlot.set(slotKey(day.id, slot.id), []);
    }
  }

  for (const item of items) {
    const dayItems = byDay.get(item.day);
    const slotItems = bySlot.get(slotKey(item.day, item.slot));
    if (!dayItems || !slotItems) {
      throw new Error(`Unknown planner location "${item.day}/${item.slot}"`);
    }
    dayItems.push(item);
    slotItems.push(item);
  }

  const groups = { byDay, bySlot };
  planGroupsCache.set(items, groups);
  return groups;
}

type TotalsCacheNode<T extends object> = {
  children: WeakMap<T, TotalsCacheNode<T>>;
  nutrition?: NutritionTotals;
};

function createTotalsCacheNode<T extends object>(): TotalsCacheNode<T> {
  return { children: new WeakMap() };
}

function memoizedNutrition<T extends object>(
  root: TotalsCacheNode<T>,
  references: T[],
  calculate: () => NutritionTotals,
): NutritionTotals {
  let node = root;
  for (const reference of references) {
    let child = node.children.get(reference);
    if (!child) {
      child = createTotalsCacheNode<T>();
      node.children.set(reference, child);
    }
    node = child;
  }
  if (node.nutrition) return node.nutrition;
  node.nutrition = calculate();
  return node.nutrition;
}

function cacheRoot<K, T extends object>(
  cache: Map<K, TotalsCacheNode<T>>,
  key: K,
): TotalsCacheNode<T> {
  let root = cache.get(key);
  if (!root) {
    root = createTotalsCacheNode<T>();
    cache.set(key, root);
  }
  return root;
}

function sumTotals(totals: NutritionTotals[]): NutritionTotals {
  return totals.reduce(
    (sum, nutrition) => ({
      kcal: sum.kcal + nutrition.kcal,
      protein: sum.protein + nutrition.protein,
      carbs: sum.carbs + nutrition.carbs,
      fat: sum.fat + nutrition.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

const slotCache = new Map<string, TotalsCacheNode<PlannedItem>>();
const dayCache = new Map<Day, TotalsCacheNode<PlannedItem>>();
const weekCache = createTotalsCacheNode<NutritionTotals>();
const itemCache = new WeakMap<PlannedItem, NutritionTotals>();
const mealCache = new WeakMap<SavedMeal, NutritionTotals>();
const goalStatusCache = new WeakMap<
  NutritionTotals,
  WeakMap<Targets, Map<number, NutritionGoalStatus>>
>();

export function selectItemNutrition(item: PlannedItem): NutritionTotals {
  const cached = itemCache.get(item);
  if (cached) return cached;
  const result = calcItemNutrition(item);
  itemCache.set(item, result);
  return result;
}

export function selectMealNutrition(meal: SavedMeal): NutritionTotals {
  const cached = mealCache.get(meal);
  if (cached) return cached;
  const result = calcMealNutrition(meal);
  mealCache.set(meal, result);
  return result;
}

export function selectSlotNutrition(
  items: PlannedItem[],
  day: Day,
  slot: MealSlot,
): NutritionTotals {
  const key = slotKey(day, slot);
  const scopedItems = groupPlanItems(items).bySlot.get(key);
  if (!scopedItems) throw new Error(`Unknown planner slot "${key}"`);
  return memoizedNutrition(cacheRoot(slotCache, key), scopedItems, () =>
    sumNutrition(scopedItems, foodsById),
  );
}

export function selectDayNutrition(items: PlannedItem[], day: Day): NutritionTotals {
  const scopedItems = groupPlanItems(items).byDay.get(day);
  if (!scopedItems) throw new Error(`Unknown planner day "${day}"`);
  return memoizedNutrition(cacheRoot(dayCache, day), scopedItems, () =>
    sumNutrition(scopedItems, foodsById),
  );
}

export function selectWeekNutrition(items: PlannedItem[]): NutritionTotals {
  const dailyTotals = days.map((day) => selectDayNutrition(items, day.id));
  return memoizedNutrition(weekCache, dailyTotals, () => sumTotals(dailyTotals));
}

export function selectNutritionGoalStatus(
  actual: NutritionTotals,
  target: Targets,
  tolerance = GOAL_TOLERANCE,
): NutritionGoalStatus {
  let targets = goalStatusCache.get(actual);
  if (!targets) {
    targets = new WeakMap();
    goalStatusCache.set(actual, targets);
  }
  let tolerances = targets.get(target);
  if (!tolerances) {
    tolerances = new Map();
    targets.set(target, tolerances);
  }
  const cached = tolerances.get(tolerance);
  if (cached) return cached;
  const result = getNutritionGoalStatus(actual, target, tolerance);
  tolerances.set(tolerance, result);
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

export function totals(ingredients: Ingredient[]): NutritionTotals {
  return sumIngredientNutrition(ingredients, foodsById);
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
