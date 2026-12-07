import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";
import { FOOD_CATEGORIES } from "../src/types.ts";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  appType: "custom",
});
after(() => vite.close());

type FoodCatalog = typeof import("../src/data/foods.ts");
const catalog = (await vite.ssrLoadModule("/src/data/foods.ts")) as FoodCatalog;

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

test("the offline catalog is indexed by id and every food category", () => {
  const { foods, foodsById, foodsByCategory, getFoodById, getFoodsByCategory } = catalog;
  assert.ok(foods.length > 1000);
  assert.equal(foodsById.size, foods.length);
  assert.deepEqual([...foodsByCategory.keys()], FOOD_CATEGORIES);
  assert.equal(
    [...foodsByCategory.values()].reduce((count, categoryFoods) => count + categoryFoods.length, 0),
    foods.length,
  );

  for (const food of foods) {
    assert.equal(getFoodById(food.id), food);
    assert.ok(getFoodsByCategory(food.category).includes(food));
  }
});

test("search uses normalized substring matching and narrows by category", () => {
  const { foods, searchFoods } = catalog;
  const sample = foods.find((food) => food.name.length >= 4);
  assert.ok(sample);

  const query = sample.name.slice(1, 4).toUpperCase();
  const normalizedQuery = normalize(query);
  const results = searchFoods({ query });
  assert.ok(results.some((food) => food.id === sample.id));
  assert.ok(results.every((food) => normalize(food.name).includes(normalizedQuery)));

  const categoryResults = searchFoods({ query, category: sample.category });
  assert.ok(categoryResults.some((food) => food.id === sample.id));
  assert.ok(categoryResults.every((food) => food.category === sample.category));
  assert.deepEqual(searchFoods(query, sample.category), categoryResults);
  assert.deepEqual(
    searchFoods({ query: "", category: sample.category }),
    catalog.getFoodsByCategory(sample.category),
  );
});
