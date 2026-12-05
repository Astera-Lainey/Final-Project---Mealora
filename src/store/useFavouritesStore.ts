import { create } from "zustand";
import { persist } from "zustand/middleware";

type FavouritesStore = {
  foodIds: string[];
  toggleFavourite: (foodId: string) => void;
};

export const useFavouritesStore = create<FavouritesStore>()(
  persist(
    (set) => ({
      foodIds: [],

      toggleFavourite: (foodId) =>
        set((state) => ({
          foodIds: state.foodIds.includes(foodId)
            ? state.foodIds.filter((id) => id !== foodId)
            : [...state.foodIds, foodId],
        })),
    }),
    { name: "mealora-favourites" }, // localStorage key
  ),
);
