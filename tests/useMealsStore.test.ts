import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

// Same in-memory localStorage stand-in as in usePlanStore.test.ts.
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
  },
});
const { useMealsStore } = await import("../src/store/useMealsStore.ts");

const meals = () => useMealsStore.getState().meals;
beforeEach(() => useMealsStore.setState({ meals: [] }));

test("updateMeal changes the name and the ingredients", () => {
  useMealsStore.getState().saveMeal("Lunch", [{ foodId: "rice", grams: 100 }]);
  const id = meals()[0].id;
  useMealsStore.getState().updateMeal(id, { name: "Big lunch" });
  useMealsStore.getState().updateMeal(id, { ingredients: [{ foodId: "fish", grams: 150 }] });
  assert.equal(meals()[0].name, "Big lunch");
  assert.deepEqual(meals()[0].ingredients, [{ foodId: "fish", grams: 150 }]);
  assert.equal(meals()[0].id, id); // same meal
});

test("updateMeal with nothing new, or for an unknown id, changes nothing", () => {
  useMealsStore.getState().saveMeal("Lunch", [{ foodId: "rice", grams: 100 }]);
  const before = meals();
  useMealsStore.getState().updateMeal(before[0].id, { name: "Lunch" });
  useMealsStore.getState().updateMeal(before[0].id, { ingredients: [{ foodId: "rice", grams: 100 }] });
  useMealsStore.getState().updateMeal("nothing", { name: "X" });
  assert.equal(meals(), before); // the very same array: no update at all
});

test("duplicateMeal adds a copy right after the original, with its own id and ingredients", () => {
  useMealsStore.getState().saveMeal("A", [{ foodId: "rice", grams: 100 }]);
  useMealsStore.getState().saveMeal("B", []);
  const idA = meals()[0].id;
  useMealsStore.getState().duplicateMeal(idA);
  assert.deepEqual(meals().map((m) => m.name), ["A", "A (copy)", "B"]);
  assert.notEqual(meals()[1].id, idA);
  // Editing the copy must not touch the original.
  useMealsStore.getState().updateMeal(meals()[1].id, { ingredients: [] });
  assert.equal(meals()[0].ingredients.length, 1);
});

test("duplicateMeal and deleteMeal ignore unknown ids", () => {
  useMealsStore.getState().saveMeal("A", []);
  const before = meals();
  useMealsStore.getState().duplicateMeal("nothing");
  assert.equal(meals(), before);
  useMealsStore.getState().deleteMeal("nothing");
  assert.equal(meals().length, 1);
});
