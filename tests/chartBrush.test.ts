import assert from "node:assert/strict";
import { test } from "node:test";
import { chartDayRange, itemIdsForChartDays } from "../src/planner/useChartBrush.ts";
import type { PlannedItem } from "../src/types.ts";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

test("chart brushing includes both ends of a forward day range", () => {
  assert.deepEqual(chartDayRange("Tue", "Thu", days), ["Tue", "Wed", "Thu"]);
});

test("chart brushing includes both ends of a reverse day range", () => {
  assert.deepEqual(chartDayRange("Sun", "Fri", days), ["Fri", "Sat", "Sun"]);
});

test("chart brushing selects every planned item in the covered days only", () => {
  const items: PlannedItem[] = [
    { id: "m1", day: "Mon", slot: "breakfast", foodId: "food-1", grams: 100 },
    { id: "t1", day: "Tue", slot: "lunch", foodId: "food-2", grams: 150 },
    { id: "t2", day: "Tue", slot: "dinner", foodId: "food-3", grams: 80 },
    { id: "f1", day: "Fri", slot: "snack", foodId: "food-4", grams: 50 },
  ];
  assert.deepEqual(itemIdsForChartDays(items, chartDayRange("Tue", "Wed", days)), ["t1", "t2"]);
});
