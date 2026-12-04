// Moves data saved by earlier versions of the app into the stores. Runs once at startup.
import { foods } from "../data/foods";
import type { Meal, PlannedItem, Profile } from "../types";
import { usePlanStore } from "./usePlanStore";
import { useProfileStore } from "./useProfileStore";

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function migrateOldData() {
  const profile = read("mealora-profile") as Profile | null;
  if (typeof profile?.weight === "number" && !useProfileStore.getState().profile) {
    useProfileStore.getState().setProfile(profile);
  }

  // Old snacks were all shown on Monday, and one portion of a food was 100 g.
  const snacks = read("mealora-planner-snacks");
  if (Array.isArray(snacks)) {
    const moved: PlannedItem[] = [];
    const unknown: Meal[] = [];
    for (const snack of snacks as Meal[]) {
      const food = foods.find((f) => f.name === snack.name);
      if (!food) unknown.push(snack);
      else
        moved.push({
          id: crypto.randomUUID(),
          day: "Mon",
          slot: "snack",
          foodId: food.id,
          grams: (snack.quantity || 1) * 100,
        });
    }
    // setState rather than addItem, so that moving old data isn't an undo step.
    if (moved.length) usePlanStore.setState((s) => ({ items: [...s.items, ...moved] }));
    // Snacks that match no food stay where they were instead of being lost.
    if (unknown.length) localStorage.setItem("mealora-planner-snacks", JSON.stringify(unknown));
    else localStorage.removeItem("mealora-planner-snacks");
  }

  for (const key of [
    "mealora-profile",
    "mealora-fruit-oat-bowl",
    "mealora-settings",
    "mealora-preferences",
  ]) {
    localStorage.removeItem(key);
  }
}
