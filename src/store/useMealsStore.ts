import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Ingredient, SavedMeal } from "../types";
import {
  PERSIST_VERSION,
  migratePersistedState,
  safePersistStorage,
  sanitizeMealsState,
  sanitizeStoredState,
} from "./persistence.ts";

type MealsStore = {
  meals: SavedMeal[];
  saveMeal: (name: string, ingredients: Ingredient[]) => void;
  // Changes a meal's name and/or ingredients. Does nothing if the meal doesn't exist or nothing
  // would change.
  updateMeal: (id: string, changes: { name?: string; ingredients?: Ingredient[] }) => void;
  duplicateMeal: (id: string) => void; // a copy right after the original, named "… (copy)"
  deleteMeal: (id: string) => void;
};

const sameIngredients = (a: Ingredient[], b: Ingredient[]) =>
  a.length === b.length && a.every((x, i) => x.foodId === b[i].foodId && x.grams === b[i].grams);

export const useMealsStore = create<MealsStore>()(
  persist(
    (set) => ({
      meals: [],

      saveMeal: (name, ingredients) =>
        set((state) => ({
          meals: [...state.meals, { id: crypto.randomUUID(), name, ingredients }],
        })),

      updateMeal: (id, changes) =>
        set((state) => {
          const meal = state.meals.find((m) => m.id === id);
          if (!meal) return state;
          const name = changes.name ?? meal.name;
          const ingredients = changes.ingredients ?? meal.ingredients;
          if (name === meal.name && sameIngredients(ingredients, meal.ingredients)) return state;
          return {
            meals: state.meals.map((m) => (m === meal ? { ...meal, name, ingredients } : m)),
          };
        }),

      duplicateMeal: (id) =>
        set((state) => {
          const index = state.meals.findIndex((m) => m.id === id);
          if (index < 0) return state;
          const meal = state.meals[index];
          const copy: SavedMeal = {
            id: crypto.randomUUID(),
            name: `${meal.name} (copy)`,
            ingredients: meal.ingredients.map((ingredient) => ({ ...ingredient })), // not shared
          };
          return { meals: [...state.meals.slice(0, index + 1), copy, ...state.meals.slice(index + 1)] };
        }),

      deleteMeal: (id) =>
        set((state) => ({
          meals: state.meals.filter((meal) => meal.id !== id),
        })),
    }),
    {
      name: "mealora-meals",
      version: PERSIST_VERSION,
      storage: safePersistStorage,
      partialize: (state) =>
        sanitizeStoredState({ meals: state.meals }, sanitizeMealsState, "mealora-meals"),
      migrate: (persistedState, version) =>
        migratePersistedState(
          persistedState,
          version,
          (value) => sanitizeStoredState(value, sanitizeMealsState, "mealora-meals"),
          { meals: [] },
        ),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...sanitizeStoredState(persistedState, sanitizeMealsState, "mealora-meals"),
      }),
    },
  ),
);
