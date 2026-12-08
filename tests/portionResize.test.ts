import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_PORTION_GRAMS,
  MIN_PORTION_GRAMS,
  portionFromDrag,
} from "../src/planner/usePortionResize.ts";

test("portion resizing snaps to ten-gram steps relative to the starting portion", () => {
  assert.equal(portionFromDrag(125, 0), 125);
  assert.equal(portionFromDrag(125, -8), 135);
  assert.equal(portionFromDrag(125, 8), 115);
});

test("portion resizing stays within the valid minimum and maximum", () => {
  assert.equal(portionFromDrag(20, 200), MIN_PORTION_GRAMS);
  assert.equal(portionFromDrag(990, -200), MAX_PORTION_GRAMS);
});
