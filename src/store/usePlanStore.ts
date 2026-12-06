import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Day, Ingredient, PlannedItem, Slot } from "../types";
import { useSelectionStore } from "./useSelectionStore.ts";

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

const sameItems = (a: PlannedItem[], b: PlannedItem[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);

// Used by every change: remember the current items for undo, and forget the redo versions.
// If the new items are the very same ones, nothing changed, so there is no undo step.
// (Returning the old state from set() makes Zustand skip the update and tell no one.)
const withHistory = (state: PlanStore, newItems: PlannedItem[]) =>
  sameItems(state.items, newItems)
    ? state
    : {
        items: newItems,
        past: [...state.past, state.items].slice(-HISTORY_LIMIT),
        future: [],
      };

// Stores are plain objects, so any code can call useSelectionStore.getState() and its actions,
// not only React components. Hooks (useSelectionStore(selector)) are only for subscribing a
// component so that it re-renders; reading or changing a store from an action needs no hook.
const pruneSelection = (items: PlannedItem[]) =>
  useSelectionStore.getState().keepOnly(items.map((item) => item.id));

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

      moveItem: (id, day, slot) => {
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
        });
        pruneSelection(get().items); // a merged item's id is gone, so it can't stay selected
      },

      removeItem: (id) => get().removeItems([id]),

      removeItems: (ids) => {
        if (ids.length === 0) return; // nothing to remove: don't create an empty undo step
        set((state) =>
          withHistory(
            state,
            state.items.filter((item) => !ids.includes(item.id)),
          ),
        );
        useSelectionStore.getState().deselect(ids); // removed items can't stay selected
      },

      setPortion: (id, grams) =>
        set((state) => {
          const item = state.items.find((other) => other.id === id);
          if (!item || item.grams === grams) return state; // nothing would change
          return withHistory(
            state,
            state.items.map((other) => (other === item ? { ...item, grams } : other)),
          );
        }),

      undo: () => {
        const { items, past, future } = get();
        if (past.length === 0) return;
        const previous = past[past.length - 1];
        set({
          items: previous,
          past: past.slice(0, -1),
          future: [...future, items],
        });
        pruneSelection(previous); // items that exist only in the undone version are gone
      },

      redo: () => {
        const { items, past, future } = get();
        if (future.length === 0) return;
        const next = future[future.length - 1];
        set({
          items: next,
          past: [...past, items].slice(-HISTORY_LIMIT),
          future: future.slice(0, -1),
        });
        pruneSelection(next);
      },
    }),
    {
      name: "mealora-plan", // localStorage key
      partialize: (state) => ({ items: state.items }), // save items only, not the history
    },
  ),
);
