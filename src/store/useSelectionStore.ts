import { create } from "zustand";

type SelectionStore = {
  selectedIds: string[];
  select: (ids: string[], mode: "replace" | "add") => void;
  toggle: (id: string) => void;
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

  clear: () => set({ selectedIds: [] }),
}));
