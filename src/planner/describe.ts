// Helpers for the callers that need a food's name for a history label.
import { displayName } from "../foodDisplay";
import { findFood } from "../nutrition";
import { usePlanStore } from "../store/usePlanStore";

// "Chicken Breast, Boneless Skinless, Cooked" -> "Chicken breast"
export const nameOfFood = (foodId: string) => displayName(findFood(foodId)?.name ?? "item").title;

// The names of some planned items. Call it BEFORE the action: afterwards removed items are gone.
export const namesOf = (ids: string[]) =>
  usePlanStore
    .getState()
    .items.filter((item) => ids.includes(item.id))
    .map((item) => nameOfFood(item.foodId));
