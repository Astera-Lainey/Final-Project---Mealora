import { createJSONStorage } from "zustand/middleware";
import type { StateStorage } from "zustand/middleware";
import type { Ingredient, PlannedItem, Profile, SavedMeal } from "../types";
import type { Targets } from "../nutrition";
import { genders, goalLimits, limits, NAME_LIMIT } from "../validation.ts";

export const PERSIST_VERSION = 1;
export const PERSISTED_STORAGE_KEYS = [
  "mealora-plan",
  "mealora-meals",
  "mealora-profile-store",
] as const;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type PersistedPlan = { items: PlannedItem[] };
type PersistedMeals = { meals: SavedMeal[] };
type PersistedProfile = { profile: Profile | null; customTargets: Targets | null };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function reportStorageError(action: string, key: string, error: unknown) {
  console.error(`Mealora could not ${action} saved data for "${key}".`, error);
}

function removeCorruptEntry(storage: StorageLike, key: string) {
  try {
    storage.removeItem(key);
  } catch (error) {
    reportStorageError("remove corrupt", key, error);
  }
}

export function createSafeStateStorage(
  getStorage: () => StorageLike | undefined = () => globalThis.localStorage,
): StateStorage {
  const discard = (key: string) => {
    try {
      const storage = getStorage();
      if (storage) removeCorruptEntry(storage, key);
    } catch (error) {
      reportStorageError("remove corrupt", key, error);
    }
  };
  return {
    getItem(key) {
      let raw: string | null;
      try {
        raw = getStorage()?.getItem(key) ?? null;
      } catch (error) {
        reportStorageError("read", key, error);
        return null;
      }
      if (raw === null) return null;

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        console.warn(`Mealora discarded malformed saved data for "${key}".`, error);
        discard(key);
        return null;
      }

      if (
        !isRecord(parsed) ||
        !isRecord(parsed.state) ||
        (parsed.version !== undefined &&
          (typeof parsed.version !== "number" ||
            !Number.isInteger(parsed.version) ||
            parsed.version < 0))
      ) {
        console.warn(`Mealora discarded incompatible saved data for "${key}".`);
        discard(key);
        return null;
      }
      return raw;
    },
    setItem(key, value) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(value);
      } catch (error) {
        reportStorageError("validate before writing", key, error);
        return;
      }
      if (!isRecord(parsed) || parsed.version !== PERSIST_VERSION || !isRecord(parsed.state)) {
        console.error(`Mealora refused to write invalid or unversioned data for "${key}".`);
        return;
      }
      try {
        const storage = getStorage();
        if (!storage) {
          reportStorageError("write", key, new Error("localStorage is unavailable."));
          return;
        }
        storage.setItem(key, value);
      } catch (error) {
        reportStorageError("write", key, error);
      }
    },
    removeItem(key) {
      try {
        const storage = getStorage();
        if (!storage) {
          reportStorageError("remove", key, new Error("localStorage is unavailable."));
          return;
        }
        storage.removeItem(key);
      } catch (error) {
        reportStorageError("remove", key, error);
      }
    },
  };
}

const stateStorage = createSafeStateStorage();
export const safePersistStorage = createJSONStorage(() => stateStorage);

export function migratePersistedState<T>(
  persistedState: unknown,
  storedVersion: number,
  sanitize: (state: unknown) => T,
  fallback: T,
): T {
  if (!Number.isInteger(storedVersion) || storedVersion < 0 || storedVersion > PERSIST_VERSION) {
    console.warn(`Mealora discarded saved data from unsupported schema version ${storedVersion}.`);
    return fallback;
  }
  return sanitize(persistedState);
}

export function sanitizeStoredState<T>(
  value: unknown,
  sanitize: (state: unknown) => T,
  storageKey: string,
): T {
  const cleaned = sanitize(value);
  if (value === undefined) return cleaned;
  let unchanged = false;
  try {
    unchanged = JSON.stringify(value) === JSON.stringify(cleaned);
  } catch (error) {
    console.warn(`Mealora discarded unserializable saved data for "${storageKey}".`, error);
  }
  if (!unchanged) {
    console.warn(`Mealora removed invalid fields from saved data for "${storageKey}".`);
  }
  return cleaned;
}

function isValidIngredient(value: unknown): value is Ingredient {
  if (!isRecord(value)) return false;
  return (
    typeof value.foodId === "string" &&
    value.foodId.length > 0 &&
    value.foodId.length <= 200 &&
    value.foodId.trim() === value.foodId &&
    typeof value.grams === "number" &&
    Number.isFinite(value.grams) &&
    value.grams > 0 &&
    value.grams <= 100_000
  );
}

const days = new Set(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
const slots = new Set(["breakfast", "lunch", "dinner", "snack"]);
const isDay = (value: unknown): value is PlannedItem["day"] =>
  typeof value === "string" && days.has(value);
const isSlot = (value: unknown): value is PlannedItem["slot"] =>
  typeof value === "string" && slots.has(value);

export function sanitizePlanState(value: unknown): PersistedPlan {
  if (!isRecord(value) || !Array.isArray(value.items)) return { items: [] };
  const seenIds = new Set<string>();
  const items: PlannedItem[] = [];
  for (const candidate of value.items.slice(0, 10_000)) {
    if (
      !isRecord(candidate) ||
      typeof candidate.id !== "string" ||
      candidate.id.length === 0 ||
      candidate.id.length > 200 ||
      seenIds.has(candidate.id) ||
      !isDay(candidate.day) ||
      !isSlot(candidate.slot) ||
      typeof candidate.foodId !== "string" ||
      candidate.foodId.length === 0 ||
      candidate.foodId.length > 200 ||
      candidate.foodId.trim() !== candidate.foodId ||
      typeof candidate.grams !== "number" ||
      !Number.isFinite(candidate.grams) ||
      candidate.grams <= 0 ||
      candidate.grams > 100_000
    ) {
      continue;
    }
    seenIds.add(candidate.id);
    items.push({
      id: candidate.id,
      day: candidate.day,
      slot: candidate.slot,
      foodId: candidate.foodId,
      grams: candidate.grams,
    });
  }
  return { items };
}

export function sanitizeMealsState(value: unknown): PersistedMeals {
  if (!isRecord(value) || !Array.isArray(value.meals)) return { meals: [] };
  const seenIds = new Set<string>();
  const meals: SavedMeal[] = [];
  for (const candidate of value.meals.slice(0, 2_000)) {
    if (
      !isRecord(candidate) ||
      typeof candidate.id !== "string" ||
      candidate.id.length === 0 ||
      candidate.id.length > 200 ||
      seenIds.has(candidate.id) ||
      typeof candidate.name !== "string" ||
      candidate.name.trim().length === 0 ||
      candidate.name.length > 200 ||
      !Array.isArray(candidate.ingredients)
    ) {
      continue;
    }
    seenIds.add(candidate.id);
    meals.push({
      id: candidate.id,
      name: candidate.name,
      ingredients: candidate.ingredients
        .slice(0, 2_000)
        .filter(isValidIngredient)
        .map(({ foodId, grams }) => ({ foodId, grams })),
    });
  }
  return { meals };
}

const goals = new Set(["Lose weight", "Maintain weight", "Gain weight"]);
const activityLevels = new Set([
  "Sedentary",
  "Lightly active",
  "Moderately active",
  "Very active",
  "Extremely active",
]);

function sanitizeProfile(value: unknown): Profile | null {
  if (
    !isRecord(value) ||
    typeof value.name !== "string" ||
    value.name.length > NAME_LIMIT ||
    typeof value.weight !== "number" ||
    !Number.isFinite(value.weight) ||
    value.weight < limits.weight.min ||
    value.weight > limits.weight.max ||
    typeof value.height !== "number" ||
    !Number.isFinite(value.height) ||
    value.height < limits.height.min ||
    value.height > limits.height.max ||
    typeof value.age !== "number" ||
    !Number.isInteger(value.age) ||
    value.age < limits.age.min ||
    value.age > limits.age.max ||
    typeof value.gender !== "string" ||
    !genders.includes(value.gender) ||
    typeof value.goal !== "string" ||
    !goals.has(value.goal) ||
    typeof value.activity !== "string" ||
    !activityLevels.has(value.activity)
  ) {
    return null;
  }
  return {
    name: value.name,
    weight: value.weight,
    height: value.height,
    age: value.age,
    gender: value.gender,
    goal: value.goal,
    activity: value.activity,
  };
}

function sanitizeTargets(value: unknown): Targets | null {
  if (!isRecord(value)) return null;
  const kcal = value.kcal;
  const protein = value.protein;
  const carbs = value.carbs;
  const fat = value.fat;
  if (
    !isValidTarget(kcal, "kcal") ||
    !isValidTarget(protein, "protein") ||
    !isValidTarget(carbs, "carbs") ||
    !isValidTarget(fat, "fat")
  )
    return null;
  return {
    kcal,
    protein,
    carbs,
    fat,
  };
}

function isValidTarget(value: unknown, key: keyof Targets): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= goalLimits[key].min &&
    value <= goalLimits[key].max
  );
}

export function sanitizeProfileState(value: unknown): PersistedProfile {
  if (!isRecord(value)) return { profile: null, customTargets: null };
  return {
    profile: value.profile === null ? null : sanitizeProfile(value.profile),
    customTargets: value.customTargets === null ? null : sanitizeTargets(value.customTargets),
  };
}

export function resetPersistedAppState() {
  for (const key of PERSISTED_STORAGE_KEYS) stateStorage.removeItem(key);
}
