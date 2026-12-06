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
  // A whole selection = one undo step. `index` (optional) is where in the slot the items go,
  // counted among the slot's other items; without it they go to the end.
  moveItems: (ids: string[], day: Day, slot: Slot, index?: number) => void;
  // "same" keeps every copy in the slot its original is in (used by "Duplicate to <day>").
  duplicateItems: (ids: string[], day: Day, slot: Slot | "same", index?: number) => void; // copies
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
// newId is used only when a new item is needed, and `at` is where that new item goes in the array
// (the end by default). The order of items in the array is their order inside a slot.
function mergeInto(
  items: PlannedItem[],
  day: Day,
  slot: Slot,
  foodId: string,
  grams: number,
  newId: string = crypto.randomUUID(),
  at: number = items.length,
): PlannedItem[] {
  const match = items.find(
    (item) => item.day === day && item.slot === slot && item.foodId === foodId,
  );
  if (!match) return [...items.slice(0, at), { id: newId, day, slot, foodId, grams }, ...items.slice(at)];
  // Rounded, so that adding decimals never shows something like 85.05000000000001 g.
  const sum = Math.round((match.grams + grams) * 1e6) / 1e6;
  return items.map((item) => (item === match ? { ...item, grams: sum } : item));
}

// Puts `moved` items into a slot, using the same merge rule as everything else:
// a slot holds each food once, so a food that is already there gets the grams added.
// Moving takes the items out of where they were (and keeps their ids); copying leaves the
// originals alone and gives the copies new ids.
// `index` says where among the slot's other items the new ones go (undefined = the end).
function placeInSlot(
  items: PlannedItem[],
  moved: PlannedItem[],
  day: Day,
  slot: Slot,
  copy: boolean,
  index?: number,
): PlannedItem[] {
  const movedIds = new Set(moved.map((item) => item.id));
  let result = copy ? items : items.filter((item) => !movedIds.has(item.id));
  // Turn "the index-th item of the slot" into a position in the whole array.
  const inSlot = result.filter((item) => item.day === day && item.slot === slot);
  let position = result.length;
  if (index !== undefined && inSlot.length > 0) {
    position =
      index < inSlot.length
        ? result.indexOf(inSlot[Math.max(0, index)]) // just before that item
        : result.indexOf(inSlot[inSlot.length - 1]) + 1; // just after the slot's last item
  }
  for (const item of moved) {
    const before = result.length;
    result = mergeInto(
      result,
      day,
      slot,
      item.foodId,
      item.grams,
      copy ? crypto.randomUUID() : item.id,
      position,
    );
    if (result.length > before) position++; // the next new item goes right after this one
  }
  return result;
}

// What the user can see: for every slot, its items in order with their values.
// Items of different slots can swap places in the array without anyone noticing, so only the
// order INSIDE each slot counts. Used to see that a reorder did nothing.
const layout = (items: PlannedItem[]) => {
  const slots = new Map<string, string[]>();
  for (const { id, day, slot, foodId, grams } of items) {
    const key = `${day}-${slot}`;
    slots.set(key, [...(slots.get(key) ?? []), `${id}|${foodId}|${grams}`]);
  }
  return JSON.stringify([...slots].sort(([a], [b]) => a.localeCompare(b)));
};
const sameLayout = (a: PlannedItem[], b: PlannedItem[]) => layout(a) === layout(b);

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

      moveItem: (id, day, slot) => get().moveItems([id], day, slot),

      moveItems: (ids, day, slot, index) => {
        set((state) => {
          // Without an index, items that already are in the target slot stay where they are.
          // With one, they take part: that is how items are reordered inside their slot.
          const moved = state.items.filter(
            (item) =>
              ids.includes(item.id) &&
              (index !== undefined || !(item.day === day && item.slot === slot)),
          );
          // Nothing to move means nothing changes, so it isn't an undo step.
          if (moved.length === 0) return state;
          // Items keep their ids (and so stay selected) unless they merge into another item.
          const result = placeInSlot(state.items, moved, day, slot, false, index);
          // A reorder that puts everything back where it was is not a change either.
          return sameLayout(state.items, result) ? state : withHistory(state, result);
        });
        pruneSelection(get().items); // a merged item's id is gone, so it can't stay selected
      },

      duplicateItems: (ids, day, slot, index) =>
        set((state) => {
          const originals = state.items.filter((item) => ids.includes(item.id));
          if (originals.length === 0) return state;
          // One group per target slot, all applied inside this one update = one undo step.
          const groups = new Map<Slot, PlannedItem[]>();
          for (const item of originals) {
            const target = slot === "same" ? item.slot : slot;
            groups.set(target, [...(groups.get(target) ?? []), item]);
          }
          let result = state.items;
          for (const [target, group] of groups) {
            result = placeInSlot(result, group, day, target, true, index);
          }
          return withHistory(state, result);
        }),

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
