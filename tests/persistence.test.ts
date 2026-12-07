import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PERSIST_VERSION,
  createSafeStateStorage,
  migratePersistedState,
  sanitizeMealsState,
  sanitizePlanState,
  sanitizeProfileState,
} from "../src/store/persistence.ts";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  };
}

const oldProfile = {
  name: "Ari",
  weight: 65,
  height: 170,
  age: 30,
  gender: "Woman",
  goal: "Maintain weight",
  activity: "Moderately active",
};
const startup = memoryStorage({
  "mealora-plan": JSON.stringify({
    state: {
      items: [
        { id: "valid", day: "Mon", slot: "lunch", foodId: "rice", grams: 100 },
        { id: "invalid", day: "Someday", slot: "lunch", foodId: "rice", grams: 100 },
      ],
    },
    version: 0,
  }),
  "mealora-meals": "{broken json",
  "mealora-profile-store": JSON.stringify({
    state: { profile: oldProfile, customTargets: null },
    version: 0,
  }),
});
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: startup.storage,
});
const warn = console.warn;
console.warn = () => {};
const [{ usePlanStore }, { useMealsStore }, { useProfileStore }] = await Promise.all([
  import("../src/store/usePlanStore.ts"),
  import("../src/store/useMealsStore.ts"),
  import("../src/store/useProfileStore.ts"),
]);
console.warn = warn;

test("safe storage removes malformed JSON and invalid Zustand envelopes", () => {
  const memory = memoryStorage({
    broken: "{not json",
    invalid: JSON.stringify({ state: [], version: PERSIST_VERSION }),
  });
  const storage = createSafeStateStorage(() => memory.storage);
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(storage.getItem("broken"), null);
    assert.equal(storage.getItem("invalid"), null);
    assert.equal(memory.values.has("broken"), false);
    assert.equal(memory.values.has("invalid"), false);
  } finally {
    console.warn = warn;
  }
});

test("safe storage accepts versioned envelopes and refuses unversioned writes", () => {
  const memory = memoryStorage();
  const storage = createSafeStateStorage(() => memory.storage);
  const valid = JSON.stringify({ state: { items: [] }, version: PERSIST_VERSION });
  storage.setItem("valid", valid);
  const error = console.error;
  console.error = () => {};
  try {
    storage.setItem("unversioned", JSON.stringify({ state: {} }));
  } finally {
    console.error = error;
  }
  assert.equal(storage.getItem("valid"), valid);
  assert.equal(memory.values.has("unversioned"), false);
});

test("stores hydrate legacy state and fall back safely when JSON is corrupted", () => {
  assert.deepEqual(usePlanStore.getState().items, [
    { id: "valid", day: "Mon", slot: "lunch", foodId: "rice", grams: 100 },
  ]);
  assert.deepEqual(useMealsStore.getState().meals, []);
  assert.equal(useProfileStore.getState().profile?.name, "Ari");
  assert.equal(startup.values.has("mealora-meals"), false);

  for (const key of ["mealora-plan", "mealora-profile-store"]) {
    const stored = JSON.parse(startup.values.get(key) ?? "null");
    assert.equal(stored.version, PERSIST_VERSION);
  }
});

test("migrations sanitize older schemas and replace unknown future versions", () => {
  const oldPlan = {
    items: [{ id: "one", day: "Mon", slot: "lunch", foodId: "rice", grams: 100 }],
  };
  assert.deepEqual(migratePersistedState(oldPlan, 0, sanitizePlanState, { items: [] }), oldPlan);
  assert.deepEqual(
    migratePersistedState({ items: "corrupt" }, 0, sanitizePlanState, { items: [] }),
    { items: [] },
  );

  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.deepEqual(
      migratePersistedState(oldPlan, PERSIST_VERSION + 1, sanitizePlanState, { items: [] }),
      { items: [] },
    );
  } finally {
    console.warn = warn;
  }
});

test("plan and meal validators drop malformed records and preserve valid data", () => {
  assert.deepEqual(
    sanitizePlanState({
      items: [
        { id: "ok", day: "Sun", slot: "dinner", foodId: "beans", grams: 80 },
        { id: "bad", day: "Funday", slot: "dinner", foodId: "beans", grams: 80 },
        { id: "duplicate", day: "Mon", slot: "lunch", foodId: "rice", grams: Number.NaN },
      ],
    }),
    {
      items: [{ id: "ok", day: "Sun", slot: "dinner", foodId: "beans", grams: 80 }],
    },
  );

  assert.deepEqual(
    sanitizeMealsState({
      meals: [
        {
          id: "meal",
          name: "Lunch",
          ingredients: [
            { foodId: "rice", grams: 100 },
            { foodId: "bad", grams: -5 },
          ],
        },
        { id: "broken", name: "", ingredients: [] },
      ],
    }),
    {
      meals: [{ id: "meal", name: "Lunch", ingredients: [{ foodId: "rice", grams: 100 }] }],
    },
  );
});

test("profile validator rejects invalid measurements, choices, and custom targets", () => {
  const profile = {
    name: "Ari",
    weight: 65,
    height: 170,
    age: 30,
    gender: "Woman",
    goal: "Maintain weight",
    activity: "Moderately active",
  };
  const validTargets = { kcal: 2000, protein: 120, carbs: 230, fat: 70 };
  assert.deepEqual(sanitizeProfileState({ profile, customTargets: validTargets }), {
    profile,
    customTargets: validTargets,
  });
  assert.deepEqual(
    sanitizeProfileState({
      profile: { ...profile, age: Number.NaN },
      customTargets: { ...validTargets, kcal: Infinity },
    }),
    { profile: null, customTargets: null },
  );
});
