import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";
import type { Food, NutritionTotals, PlannedItem, Profile, SavedMeal } from "../src/types.ts";
import type { Targets } from "../src/nutrition.ts";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  appType: "custom",
});
after(() => vite.close());

type NutritionModule = typeof import("../src/nutrition.ts");
type FoodCatalog = typeof import("../src/data/foods.ts");
const nutrition = (await vite.ssrLoadModule("/src/nutrition.ts")) as NutritionModule;
const catalog = (await vite.ssrLoadModule("/src/data/foods.ts")) as FoodCatalog;
const {
  calcDayNutrition,
  calcItemNutrition,
  calcMacroShares,
  calcMealNutrition,
  calcSlotNutrition,
  calcWeekNutrition,
  calculateTargets,
  getGoalStatus,
  getNutritionGoalStatus,
  selectDayNutrition,
  selectMealNutrition,
  selectNutritionGoalStatus,
  selectScaledTargets,
  selectSlotNutrition,
  selectWeekNutrition,
} = nutrition;

const foodIndex = new Map<string, Food>([
  [
    "a",
    {
      id: "a",
      name: "Food A",
      category: "Fruits",
      kcal: 100,
      protein: 10,
      carbs: 20,
      fat: 5,
      servingGrams: 100,
    },
  ],
  [
    "b",
    {
      id: "b",
      name: "Food B",
      category: "Proteins",
      kcal: 200,
      protein: 20,
      carbs: 30,
      fat: 10,
      servingGrams: 100,
    },
  ],
]);

const plan: PlannedItem[] = [
  { id: "1", day: "Mon", slot: "breakfast", foodId: "a", grams: 150 },
  { id: "2", day: "Mon", slot: "breakfast", foodId: "b", grams: 50 },
  { id: "3", day: "Mon", slot: "lunch", foodId: "b", grams: 100 },
  { id: "4", day: "Tue", slot: "dinner", foodId: "a", grams: 100 },
];

const totals = (kcal: number, protein: number, carbs: number, fat: number): NutritionTotals => ({
  kcal,
  protein,
  carbs,
  fat,
});

test("item portions scale all nutrients by grams per 100 g", () => {
  assert.deepEqual(calcItemNutrition(plan[0], foodIndex), totals(150, 15, 30, 7.5));
});

test("saved meals sum the nutrition of their ingredients", () => {
  const meal: SavedMeal = {
    id: "meal",
    name: "Mixed meal",
    ingredients: [
      { foodId: "a", grams: 200 },
      { foodId: "b", grams: 50 },
    ],
  };
  assert.deepEqual(calcMealNutrition(meal, foodIndex), totals(300, 30, 55, 15));
});

test("slot, day, and week totals aggregate the matching planned items", () => {
  assert.deepEqual(
    calcSlotNutrition(plan, "Mon", "breakfast", foodIndex),
    totals(250, 25, 45, 12.5),
  );
  assert.deepEqual(calcDayNutrition(plan, "Mon", foodIndex), totals(450, 45, 75, 22.5));
  assert.deepEqual(calcWeekNutrition(plan, foodIndex), totals(550, 55, 95, 27.5));
});

test("macro shares use calories from protein, carbs, and fat", () => {
  const shares = calcMacroShares(totals(0, 10, 20, 10));
  assert.equal(Math.round(shares.protein), 19);
  assert.equal(Math.round(shares.carbs), 38);
  assert.equal(Math.round(shares.fat), 43);
  assert.ok(Math.abs(shares.protein + shares.carbs + shares.fat - 100) < 1e-10);
});

test("goal status applies the inclusive ten-percent tolerance", () => {
  assert.equal(getGoalStatus(89, 100), "under");
  assert.equal(getGoalStatus(90, 100), "on-track");
  assert.equal(getGoalStatus(110, 100), "on-track");
  assert.equal(getGoalStatus(111, 100), "exceeded");
  assert.equal(getGoalStatus(100, 0), "under");

  assert.deepEqual(getNutritionGoalStatus(totals(100, 50, 200, 50), totals(100, 50, 200, 50)), {
    kcal: "on-track",
    protein: "on-track",
    carbs: "on-track",
    fat: "on-track",
  });
});

test("selectors reuse unaffected day and slot totals after a local plan change", () => {
  const firstFoodId = catalog.foods[0].id;
  const secondFoodId = catalog.foods[1].id;
  const memoPlan: PlannedItem[] = [
    { ...plan[0], foodId: firstFoodId },
    { ...plan[1], foodId: secondFoodId },
    { ...plan[2], foodId: secondFoodId },
    { ...plan[3], foodId: firstFoodId },
  ];
  const initialWeek = selectWeekNutrition(memoPlan);
  const initialMonday = selectDayNutrition(memoPlan, "Mon");
  const initialTuesday = selectDayNutrition(memoPlan, "Tue");
  const initialBreakfast = selectSlotNutrition(memoPlan, "Mon", "breakfast");
  assert.ok(initialMonday.kcal > 0);
  assert.strictEqual(selectWeekNutrition(memoPlan), initialWeek);

  const alternatePlan = memoPlan.map((item) =>
    item.id === "1" ? { ...item, grams: item.grams + 50 } : item,
  );
  assert.notStrictEqual(selectDayNutrition(alternatePlan, "Mon"), initialMonday);
  assert.strictEqual(selectDayNutrition(memoPlan, "Mon"), initialMonday);
  assert.strictEqual(selectSlotNutrition(memoPlan, "Mon", "breakfast"), initialBreakfast);

  const updatedPlan: PlannedItem[] = [
    ...memoPlan,
    { id: "5", day: "Mon", slot: "dinner", foodId: firstFoodId, grams: 100 },
  ];
  assert.notStrictEqual(selectDayNutrition(updatedPlan, "Mon"), initialMonday);
  assert.strictEqual(selectDayNutrition(updatedPlan, "Tue"), initialTuesday);
  assert.strictEqual(selectSlotNutrition(updatedPlan, "Mon", "breakfast"), initialBreakfast);
  assert.notStrictEqual(selectWeekNutrition(updatedPlan), initialWeek);
});

test("goal selectors and scaled targets are memoized by their input references", () => {
  const actual = totals(100, 20, 10, 5);
  const targets: Targets = totals(100, 20, 10, 5);
  const status = selectNutritionGoalStatus(actual, targets);
  assert.strictEqual(selectNutritionGoalStatus(actual, targets), status);
  assert.strictEqual(selectScaledTargets(targets, 7), selectScaledTargets(targets, 7));

  const meal: SavedMeal = {
    id: "memo-meal",
    name: "Memoized meal",
    ingredients: [{ foodId: catalog.foods[0].id, grams: 100 }],
  };
  assert.strictEqual(selectMealNutrition(meal), selectMealNutrition(meal));
});

const makeProfile = (overrides: Partial<Profile> = {}): Profile => ({
  name: "Test profile",
  weight: 70,
  height: 170,
  age: 30,
  gender: "Woman",
  goal: "Maintain weight",
  activity: "Moderately active",
  ...overrides,
});

test("daily targets use the profile's activity, goal, sex, and measurements", () => {
  const maintenance = calculateTargets(makeProfile());
  const weightLoss = calculateTargets(makeProfile({ goal: "Lose weight", activity: "Sedentary" }));
  const weightGain = calculateTargets(
    makeProfile({ goal: "Gain weight", activity: "Very active" }),
  );
  const differentProfile = calculateTargets(
    makeProfile({
      name: "Second profile",
      weight: 86,
      height: 178,
      age: 42,
      gender: "Man",
    }),
  );

  assert.deepEqual(maintenance, { kcal: 2250, protein: 112, carbs: 282, fat: 75 });
  assert.deepEqual(weightLoss, { kcal: 1240, protein: 109, carbs: 109, fat: 41 });
  assert.deepEqual(weightGain, { kcal: 2800, protein: 112, carbs: 379, fat: 93 });
  assert.deepEqual(differentProfile, { kcal: 2740, protein: 138, carbs: 342, fat: 91 });
});

test("daily targets are unavailable for invalid profile measurements or choices", () => {
  assert.equal(calculateTargets(makeProfile({ weight: Number.NaN })), null);
  assert.equal(calculateTargets(makeProfile({ height: 0 })), null);
  assert.equal(calculateTargets(makeProfile({ age: 30.5 })), null);
  assert.equal(calculateTargets(makeProfile({ gender: "Other" })), null);
});
