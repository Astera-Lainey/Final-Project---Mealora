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
  removeItems: (ids: string[]) => void; // several at once = one undo step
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

// Puts food in a slot. A slot holds each food only once, so adding it again adds to its grams.
// newId is used only when a new item is needed.
function mergeInto(
  items: PlannedItem[],
  day: Day,
  slot: Slot,
  foodId: string,
  grams: number,
  newId: string = crypto.randomUUID(),
): PlannedItem[] {
  const match = items.find(
    (item) => item.day === day && item.slot === slot && item.foodId === foodId,
  );
  if (!match) return [...items, { id: newId, day, slot, foodId, grams }];
  // Rounded, so that adding decimals never shows something like 85.05000000000001 g.
  const sum = Math.round((match.grams + grams) * 1e6) / 1e6;
  return items.map((item) => (item === match ? { ...item, grams: sum } : item));
}

export const usePlanStore = create<PlanStore>()(
  persist(
    (set, get) => ({
      items: [],
      past: [],
      future: [],

      addItem: (day, slot, foodId, grams) =>
        set((state) => withHistory(state, mergeInto(state.items, day, slot, foodId, grams))),

      // Each ingredient is merged into the result of the one before, then saved all at once.
      addItems: (day, slot, ingredients) =>
        set((state) =>
          withHistory(
            state,
            ingredients.reduce(
              (items, { foodId, grams }) => mergeInto(items, day, slot, foodId, grams),
              state.items,
            ),
          ),
        ),

      moveItem: (id, day, slot) =>
        set((state) => {
          const moved = state.items.find((item) => item.id === id);
          // Moving an item to where it already is changes nothing, so it isn't an undo step.
          if (!moved || (moved.day === day && moved.slot === slot)) return state;
          const others = state.items.filter((item) => item !== moved);
          // The item keeps its id (and so stays selected) unless it merges into another one.
          return withHistory(
            state,
            mergeInto(others, day, slot, moved.foodId, moved.grams, moved.id),
          );
        }),

      removeItem: (id) =>
        set((state) =>
          withHistory(
            state,
            state.items.filter((item) => item.id !== id),
          ),
        ),

        removeItems: (ids) => {
        if (ids.length === 0) return; // nothing to remove: don't create an empty undo step
        set((state) =>
          withHistory(
            state,
            state.items.filter((item) => !ids.includes(item.id)),
          ),
        );
      },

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
