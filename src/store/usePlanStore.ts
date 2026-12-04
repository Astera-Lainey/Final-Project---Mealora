import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Day, Ingredient, PlannedItem, Slot } from "../types";

const HISTORY_LIMIT = 50;

type PlanStore = {
  items: PlannedItem[];
  past: PlannedItem[][]; // earlier versions of items, oldest first
  future: PlannedItem[][]; // undone versions, the next one to redo is last
  addItem: (day: Day, slot: Slot, foodId: string, grams: number) => void;
  addItems: (day: Day, slot: Slot, ingredients: Ingredient[]) => void; // one undo step
  moveItem: (id: string, day: Day, slot: Slot) => void;
  removeItem: (id: string) => void;
  setPortion: (id: string, grams: number) => void;
  undo: () => void;
  redo: () => void;
};

// Used by every change: remember the current items for undo, and forget the redo versions.
const withHistory = (state: PlanStore, newItems: PlannedItem[]) => ({
  items: newItems,
  past: [...state.past, state.items].slice(-HISTORY_LIMIT),
  future: [],
});

export const usePlanStore = create<PlanStore>()(
  persist(
    (set, get) => ({
      items: [],
      past: [],
      future: [],

      addItem: (day, slot, foodId, grams) =>
        set((state) =>
          withHistory(state, [
            ...state.items,
            { id: crypto.randomUUID(), day, slot, foodId, grams },
          ]),
        ),

      addItems: (day, slot, ingredients) =>
        set((state) =>
          withHistory(state, [
            ...state.items,
            ...ingredients.map(({ foodId, grams }) => ({
              id: crypto.randomUUID(),
              day,
              slot,
              foodId,
              grams,
            })),
          ]),
        ),

      moveItem: (id, day, slot) =>
        set((state) =>
          withHistory(
            state,
            state.items.map((item) => (item.id === id ? { ...item, day, slot } : item)),
          ),
        ),

      removeItem: (id) =>
        set((state) =>
          withHistory(
            state,
            state.items.filter((item) => item.id !== id),
          ),
        ),

      setPortion: (id, grams) =>
        set((state) =>
          withHistory(
            state,
            state.items.map((item) => (item.id === id ? { ...item, grams } : item)),
          ),
        ),

      undo: () => {
        const { items, past, future } = get();
        if (past.length === 0) return;
        set({
          items: past[past.length - 1],
          past: past.slice(0, -1),
          future: [...future, items],
        });
      },

      redo: () => {
        const { items, past, future } = get();
        if (future.length === 0) return;
        set({
          items: future[future.length - 1],
          past: [...past, items].slice(-HISTORY_LIMIT),
          future: future.slice(0, -1),
        });
      },
    }),
    {
      name: "mealora-plan", // localStorage key
      partialize: (state) => ({ items: state.items }), // save items only, not the history
    },
  ),
);
