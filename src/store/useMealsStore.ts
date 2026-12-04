import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Ingredient, SavedMeal } from "../types";

type MealsStore = {
  meals: SavedMeal[];
  saveMeal: (name: string, ingredients: Ingredient[]) => void;
  deleteMeal: (id: string) => void;
};

export const useMealsStore = create<MealsStore>()(
  persist(
    (set) => ({
      meals: [],

      saveMeal: (name, ingredients) =>
        set((state) => ({
          meals: [...state.meals, { id: crypto.randomUUID(), name, ingredients }],
        })),

      deleteMeal: (id) =>
        set((state) => ({
          meals: state.meals.filter((meal) => meal.id !== id),
        })),
    }),
    { name: "mealora-meals" }, // localStorage key
  ),
);
