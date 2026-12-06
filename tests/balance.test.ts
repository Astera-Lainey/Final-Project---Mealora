import assert from "node:assert/strict";
import { test } from "node:test";
import { BALANCE_TOLERANCE, dayInBalance, weekInBalance } from "../src/balance.ts";
import { checkTargets } from "../src/validation.ts";

test("the tolerance is ±10%", () => {
  assert.equal(BALANCE_TOLERANCE, 0.1);
});

test("a day is in balance within 10% of the target, edges included", () => {
  assert.ok(dayInBalance(2000, 2000));
  assert.ok(dayInBalance(1800, 2000)); // exactly -10%
  assert.ok(dayInBalance(2200, 2000)); // exactly +10%
  assert.ok(!dayInBalance(1799, 2000));
  assert.ok(!dayInBalance(2201, 2000));
  assert.ok(!dayInBalance(0, 2000)); // an empty day
});

test("a day can't be in balance without a target", () => {
  assert.ok(!dayInBalance(0, 0));
  assert.ok(!dayInBalance(2000, NaN));
});

test("the week is in balance only when all 7 days are", () => {
  const week = [2000, 1900, 2100, 2000, 1850, 2150, 2000];
  assert.ok(weekInBalance(week, 2000));
  assert.ok(!weekInBalance([...week.slice(0, 6), 1500], 2000)); // one day is off
  assert.ok(!weekInBalance([...week.slice(0, 6), 0], 2000)); // one day is empty
  assert.ok(!weekInBalance(week.slice(0, 6), 2000)); // not 7 days
  assert.ok(!weekInBalance(week, undefined)); // no target
});

test("checkTargets accepts sensible goals and rejects the rest", () => {
  const ok = { kcal: "2000", protein: "120", carbs: "230", fat: "70" };
  assert.deepEqual(checkTargets(ok).targets, { kcal: 2000, protein: 120, carbs: 230, fat: 70 });
  assert.equal(checkTargets(ok).error, "");
  assert.notEqual(checkTargets({ ...ok, kcal: "" }).error, ""); // empty
  assert.notEqual(checkTargets({ ...ok, kcal: "100" }).error, ""); // too low
  assert.notEqual(checkTargets({ ...ok, protein: "9999" }).error, ""); // too high
  assert.equal(checkTargets({ ...ok, fat: "abc" }).targets, null);
});
