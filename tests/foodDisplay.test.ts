import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { imageRules } from "../src/data/foodImages.ts";
import {
  displayName,
  foodTag,
  groupFoods,
  groupSubtitle,
  macroLabel,
  macroSplit,
  pictureFor,
  preparation,
} from "../src/foodDisplay.ts";
import type { Food } from "../src/types.ts";

const food = (name: string, kcal = 100, protein = 10, carbs = 10, fat = 2): Food => ({
  id: name,
  name,
  category: "Proteins",
  kcal,
  protein,
  carbs,
  fat,
  servingGrams: 100,
});

test("macro split uses 4, 4 and 9 kcal per gram", () => {
  const split = macroSplit(food("x", 100, 9, 9, 4))!;
  assert.deepEqual(split, { protein: 1 / 3, carbs: 1 / 3, fat: 1 / 3 });
});

test("macro split guards against nothing to divide", () => {
  assert.equal(macroSplit(food("Water", 0, 0, 0, 0)), null);
  assert.equal(macroSplit(food("Vodka", 231, 0, 0, 0)), null);
  assert.equal(macroSplit(food("Almost nothing", 0.4, 0.1, 0, 0)), null);
});

test("missing macros count as zero", () => {
  const incomplete = { kcal: 50, protein: 5 } as Food;
  assert.deepEqual(macroSplit(incomplete), { protein: 1, carbs: 0, fat: 0 });
});

test("the label rounds each share", () => {
  assert.equal(macroLabel({ protein: 0.8, carbs: 0, fat: 0.2 }), "Protein 80%, carbs 0%, fat 20%");
});

test("tags", () => {
  assert.equal(foodTag(food("a", 150, 30, 0, 3))!.label, "High protein");
  assert.equal(foodTag(food("b", 130, 2, 28, 0))!.label, "High carb");
  assert.equal(foodTag(food("c", 700, 0, 0, 80))!.label, "Rich in fat");
  assert.equal(foodTag(food("d", 100, 9, 9, 4))!.label, "Balanced");
  assert.equal(foodTag(food("Half", 80, 10, 10, 0))!.label, "High protein"); // exactly 50%
  assert.equal(foodTag(food("Water", 0, 0, 0, 0))!.label, "No calories");
  assert.equal(foodTag(food("Vodka", 231, 0, 0, 0)), null);
});

test("pictures", () => {
  const expected: [string, string | null][] = [
    ["Chicken Breast, Boneless Skinless, Cooked", "poultry-leg"],
    ["Large Eggs", "egg"],
    ["Eggplant", "eggplant"],
    ["Peanut Butter", "peanuts"],
    ["Butter Lettuce", "leafy-green"],
    ["Egg Noodles", "spaghetti"],
    ["Apple Pie", "pie"],
    ["Tuna, Canned in Water", "fish"],
    ["Coffee, With Milk", "hot-beverage"],
    ["Sweet Potatoes", "roasted-sweet-potato"],
    ["Water", "droplet"],
    ["Sugar-Free Gelatin", null],
    ["Tofu", null],
  ];
  for (const [name, picture] of expected) assert.equal(pictureFor(name), picture, name);
});

test("every picture in the keyword map has a bundled file", () => {
  for (const [picture] of imageRules) {
    assert.ok(existsSync(`public/assets/food/${picture}.webp`), picture);
  }
});

test("names split at the first comma, in sentence case", () => {
  assert.deepEqual(displayName("Chicken Breast, Boneless Skinless, Cooked"), {
    title: "Chicken breast",
    subtitle: "Boneless, skinless, cooked",
  });
  assert.deepEqual(displayName("Whole Milk"), { title: "Whole milk", subtitle: "" });
  assert.equal(displayName("Honey Nut Cheerios").title, "Honey Nut Cheerios");
  assert.equal(displayName("Greek Yogurt").title, "Greek yogurt");
  assert.equal(displayName("BBQ Sauce").title, "BBQ sauce");
  assert.equal(displayName("T-Bone Steak").title, "T-Bone steak");
  assert.equal(displayName("All-Purpose Flour").title, "All-purpose flour");
});

test("preparation state", () => {
  assert.equal(preparation("Rice, Cooked"), "cooked");
  assert.equal(preparation("Rice, Uncooked"), "uncooked");
  assert.equal(preparation("Carrots"), "uncooked");
});

test("cooked and raw variants never share a group", () => {
  const groups = groupFoods([
    food("Salmon, Raw", 200),
    food("Salmon, Cooked", 206),
    food("Salmon, Frozen", 208),
  ]);
  assert.deepEqual(
    groups.map((group) => group.foods.map((f) => f.name)),
    [["Salmon, Raw", "Salmon, Frozen"], ["Salmon, Cooked"]],
  );
  assert.equal(groupSubtitle(groups[0]), "Raw · 1 more variety");
});

test("calories more than 2× apart are not grouped", () => {
  assert.equal(groupFoods([food("Oats", 100), food("Oats, Dry", 201)]).length, 2);
  assert.equal(groupFoods([food("Oats", 100), food("Oats, Dry", 200)]).length, 1);
  assert.equal(groupFoods([food("Tea", 0), food("Tea, Sweet", 30)]).length, 2);
});

test("every food in the data can be displayed", () => {
  const foods: Food[] = JSON.parse(readFileSync("src/data/foods.json", "utf8"));
  const grouped = groupFoods(foods).flatMap((group) => group.foods);
  assert.equal(grouped.length, foods.length);
  assert.ok(foods.every((f) => displayName(f.name).title));
});
