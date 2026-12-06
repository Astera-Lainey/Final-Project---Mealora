import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addedLabel,
  clearedLabel,
  duplicatedLabel,
  movedLabel,
  portionLabel,
  removedLabel,
} from "../src/planner/labels.ts";

test("history labels read like the examples", () => {
  assert.equal(addedLabel("Banana", "Mon", "lunch"), "Added Banana to Mon lunch");
  assert.equal(movedLabel(["a", "b", "c"], "Tue", "dinner"), "Moved 3 items to Tue dinner");
  assert.equal(movedLabel(["Rice"], "Tue", "dinner"), "Moved Rice to Tue dinner");
  assert.equal(portionLabel("Rice", 150, 200), "Portion of Rice: 150 g → 200 g");
});

test("duplicate labels handle the 'keep each slot' case", () => {
  assert.equal(duplicatedLabel(["Rice", "Fish"], "Fri", "same"), "Duplicated 2 items to Fri");
  assert.equal(duplicatedLabel(["Rice"], "Fri", "snack"), "Duplicated Rice to Fri snack");
});

test("remove and clear labels", () => {
  assert.equal(removedLabel(["Eggs"]), "Removed Eggs");
  assert.equal(removedLabel(["a", "b"]), "Removed 2 items");
  assert.equal(clearedLabel("Sun", "breakfast"), "Cleared Sun breakfast");
});
