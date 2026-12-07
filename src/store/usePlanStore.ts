import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Day, Ingredient, PlannedItem, Slot } from "../types";
import { useSelectionStore } from "./useSelectionStore.ts";
import {
  PERSIST_VERSION,
  migratePersistedState,
  safePersistStorage,
  sanitizePlanState,
  sanitizeStoredState,
} from "./persistence.ts";

const HISTORY_LIMIT = 50;

// One point in the history: the items at that point, and what the user did to get there
// ("Added Banana to Mon lunch"). Shown in the History panel.
export type HistoryEntry = { label: string; items: PlannedItem[] };

// Every action that changes the plan ends with an optional `label` for its history entry.
// Callers describe what the user did; without one, a general label is used.
type PlanStore = {
  items: PlannedItem[];
  label: string; // what produced the current items
  past: HistoryEntry[]; // earlier points, oldest first
  future: HistoryEntry[]; // undone points, the next one to redo is last
  addItem: (day: Day, slot: Slot, foodId: string, grams: number, label?: string) => void;
  addItems: (day: Day, slot: Slot, ingredients: Ingredient[], label?: string) => void; // one undo step
  moveItem: (id: string, day: Day, slot: Slot, label?: string) => void;
  // A whole selection = one undo step. `index` (optional) is where in the slot the items go,
  // counted among the slot's other items; without it they go to the end.
  moveItems: (ids: string[], day: Day, slot: Slot, index?: number, label?: string) => void;
  // "same" keeps every copy in the slot its original is in (used by "Duplicate to <day>").
  duplicateItems: (
    ids: string[],
    day: Day,
    slot: Slot | "same",
    index?: number,
    label?: string,
  ) => void;
  removeItem: (id: string, label?: string) => void;
  removeItems: (ids: string[], label?: string) => void; // several at once = one undo step
  setPortion: (id: string, grams: number, label?: string) => void;
  undo: () => void;
  redo: () => void;
  // Goes to ANY point of the history (0 = the oldest) as ONE step. The points after it can still be
  // redone, and the points before it can still be undone: nothing is thrown away.
  jumpTo: (index: number) => void;
};

const START = "Start"; // the label of the first point of the history

const sameItems = (a: PlannedItem[], b: PlannedItem[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);

// Used by every change: remember the current items for undo, and forget the redo versions.
// If the new items are the very same ones, nothing changed, so there is no undo step.
// (Returning the old state from set() makes Zustand skip the update and tell no one.)
const withHistory = (state: PlanStore, newItems: PlannedItem[], label: string) =>
  sameItems(state.items, newItems)
    ? state
    : {
        items: newItems,
        label,
        past: [...state.past, { label: state.label, items: state.items }].slice(-HISTORY_LIMIT),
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
      label: START,
      past: [],
      future: [],

      addItem: (day, slot, foodId, grams, label = "Added an item") =>
        set((state) =>
          withHistory(state, mergeInto(state.items, day, slot, foodId, grams), label),
        ),

      // Each ingredient is merged into the result of the one before, then saved all at once.
      addItems: (day, slot, ingredients, label = "Added items") =>
        set((state) =>
          withHistory(
            state,
            ingredients.reduce(
              (items, { foodId, grams }) => mergeInto(items, day, slot, foodId, grams),
              state.items,
            ),
            label,
          ),
        ),

      moveItem: (id, day, slot, label) => get().moveItems([id], day, slot, undefined, label),

      moveItems: (ids, day, slot, index, label = "Moved items") => {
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
          return sameLayout(state.items, result) ? state : withHistory(state, result, label);
        });
        pruneSelection(get().items); // a merged item's id is gone, so it can't stay selected
      },

      duplicateItems: (ids, day, slot, index, label = "Duplicated items") =>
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
          return withHistory(state, result, label);
        }),

      removeItem: (id, label) => get().removeItems([id], label),

      removeItems: (ids, label = "Removed items") => {
        if (ids.length === 0) return; // nothing to remove: don't create an empty undo step
        set((state) =>
          withHistory(
            state,
            state.items.filter((item) => !ids.includes(item.id)),
            label,
          ),
        );
        useSelectionStore.getState().deselect(ids); // removed items can't stay selected
      },

      setPortion: (id, grams, label = "Changed a portion") =>
        set((state) => {
          const item = state.items.find((other) => other.id === id);
          if (!item || item.grams === grams) return state; // nothing would change
          return withHistory(
            state,
            state.items.map((other) => (other === item ? { ...item, grams } : other)),
            label,
          );
        }),

      undo: () => {
        const { items, label, past, future } = get();
        if (past.length === 0) return;
        const previous = past[past.length - 1];
        set({
          items: previous.items,
          label: previous.label,
          past: past.slice(0, -1),
          future: [...future, { label, items }], // the point we leave can be redone
        });
        pruneSelection(previous.items); // items that exist only in the undone version are gone
      },

      redo: () => {
        const { items, label, past, future } = get();
        if (future.length === 0) return;
        const next = future[future.length - 1];
        set({
          items: next.items,
          label: next.label,
          past: [...past, { label, items }].slice(-HISTORY_LIMIT),
          future: future.slice(0, -1),
        });
        pruneSelection(next.items);
      },

      jumpTo: (index) => {
        const { items, label, past, future } = get();
        // The whole history in time order: the past, now, then the future (stored newest first).
        const timeline: HistoryEntry[] = [...past, { label, items }, ...[...future].reverse()];
        if (index === past.length || index < 0 || index >= timeline.length) return; // nowhere to go
        const target = timeline[index];
        set({
          items: target.items,
          label: target.label,
          past: timeline.slice(0, index),
          future: timeline.slice(index + 1).reverse(), // the next one to redo stays last
        });
        pruneSelection(target.items);
      },
    }),
    {
      name: "mealora-plan", // localStorage key
      version: PERSIST_VERSION,
      storage: safePersistStorage,
      partialize: (state) =>
        sanitizeStoredState({ items: state.items }, sanitizePlanState, "mealora-plan"), // save items only, not the history
      migrate: (persistedState, version) =>
        migratePersistedState(
          persistedState,
          version,
          (value) => sanitizeStoredState(value, sanitizePlanState, "mealora-plan"),
          { items: [] },
        ),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...sanitizeStoredState(persistedState, sanitizePlanState, "mealora-plan"),
      }),
    },
  ),
);
