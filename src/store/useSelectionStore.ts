import { create } from "zustand";

type SelectionStore = {
  selectedIds: string[];
  select: (ids: string[], mode: "replace" | "add") => void;
  toggle: (id: string) => void;
  deselect: (ids: string[]) => void; // for items that were deleted
  keepOnly: (existingIds: string[]) => void; // drops selected ids that no longer exist
  clear: () => void;
};

export const useSelectionStore = create<SelectionStore>()((set) => ({
  selectedIds: [],

  // A Set keeps each value only once, which removes duplicates.
  select: (ids, mode) =>
    set((state) => ({
      selectedIds: [...new Set(mode === "add" ? [...state.selectedIds, ...ids] : ids)],
    })),

  // For Ctrl/Cmd+click.
  toggle: (id) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter((selected) => selected !== id)
        : [...state.selectedIds, id],
    })),

  // Returning the same state when nothing changes means nothing re-renders.
  deselect: (ids) =>
    set((state) =>
      state.selectedIds.some((id) => ids.includes(id))
        ? { selectedIds: state.selectedIds.filter((id) => !ids.includes(id)) }
        : state,
    ),

  keepOnly: (existingIds) =>
    set((state) =>
      state.selectedIds.every((id) => existingIds.includes(id))
        ? state
        : { selectedIds: state.selectedIds.filter((id) => existingIds.includes(id)) },
    ),

  clear: () => set((state) => (state.selectedIds.length === 0 ? state : { selectedIds: [] })),
}));
