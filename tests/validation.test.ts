import assert from "node:assert/strict";
import { test } from "node:test";
import { bmiCategory, checkBasics, limits } from "../src/validation.ts";

const validBasics = {
  weight: "70",
  height: "170",
  age: "30",
  gender: "Woman",
};

test("profile validation accepts inclusive lower and upper limits", () => {
  const lower = checkBasics({
    ...validBasics,
    weight: String(limits.weight.min),
    height: String(limits.height.min),
    age: String(limits.age.min),
  });
  const upper = checkBasics({
    ...validBasics,
    weight: String(limits.weight.max),
    height: String(limits.height.max),
    age: String(limits.age.max),
  });

  assert.equal(lower.valid, true);
  assert.equal(upper.valid, true);
});

test("profile validation rejects values below and above each range", () => {
  const cases = [
    { field: "weight", value: String(limits.weight.min - 0.1) },
    { field: "weight", value: String(limits.weight.max + 0.1) },
    { field: "height", value: String(limits.height.min - 0.1) },
    { field: "height", value: String(limits.height.max + 0.1) },
    { field: "age", value: String(limits.age.min - 1) },
    { field: "age", value: String(limits.age.max + 1) },
  ] as const;

  for (const { field, value } of cases) {
    const result = checkBasics({ ...validBasics, [field]: value });
    assert.equal(result.valid, false, `${field}=${value} should be rejected`);
    assert.notEqual(result.errors[field], "");
  }
});

test("profile validation rejects empty, non-finite, zero, and negative measurements", () => {
  for (const field of ["weight", "height", "age"] as const) {
    for (const value of ["", "  ", "NaN", "Infinity", "0", "-1", "not a number"]) {
      const result = checkBasics({ ...validBasics, [field]: value });
      assert.equal(result.valid, false, `${field}=${JSON.stringify(value)} should be rejected`);
      assert.notEqual(result.errors[field], "");
    }
  }
});

test("profile validation requires whole-number ages and a selected gender", () => {
  const fractionalAge = checkBasics({ ...validBasics, age: "30.5" });
  assert.equal(fractionalAge.errors.age, "Age must be a whole number.");

  const missingGender = checkBasics({ ...validBasics, gender: "" });
  assert.equal(missingGender.errors.gender, "Choose a gender.");
  assert.equal(missingGender.valid, false);
});

test("BMI is unavailable when weight or height is invalid", () => {
  assert.equal(checkBasics({ ...validBasics, weight: "29" }).bmi, null);
  assert.equal(checkBasics({ ...validBasics, height: "251" }).bmi, null);
});

test("BMI categories use the exact thresholds rather than rounded display values", () => {
  assert.equal(bmiCategory(18.499), "Below the standard range");
  assert.equal(bmiCategory(18.5), "Within the standard range");
  assert.equal(bmiCategory(24.999), "Within the standard range");
  assert.equal(bmiCategory(25), "In the overweight range");
  assert.equal(bmiCategory(29.999), "In the overweight range");
  assert.equal(bmiCategory(30), "In the obesity range");
});
