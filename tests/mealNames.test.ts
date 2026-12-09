import assert from "node:assert/strict";
import { test } from "node:test";
import { autoMealName, mealNameError } from "../src/mealNames.ts";

test("an automatic name uses the first two ingredients and counts the rest", () => {
  assert.equal(
    autoMealName(["Chicken breast", "Eggs", "Rice", "Whole milk", "Oats"]),
    "Chicken breast & eggs + 3 more",
  );
  assert.equal(autoMealName(["Chicken breast", "Eggs"]), "Chicken breast & eggs");
  assert.equal(autoMealName(["Banana"]), "Banana");
});

test("a meal name needs 2 characters once trimmed", () => {
  assert.equal(mealNameError("  a "), "Use at least 2 characters.");
  assert.equal(mealNameError("  ab "), "");
  assert.equal(mealNameError("   "), "Give the meal a name.");
  assert.equal(mealNameError("   ", { allowEmpty: true }), "");
});
