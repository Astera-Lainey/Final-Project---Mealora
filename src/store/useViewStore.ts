import { create } from "zustand";
import type { Day, Slot } from "../types";
import { today } from "../nutrition";

// Which day the planner shows in its side panel. It lives in a store (and not in the Planner's own
// state) so that another page can set it before opening the planner: "Add to planner" in the
// Explorer picks a day, and the planner then opens on that day. Not saved: it is only a view.
// focusSlot is a one-time request ("+ Add" on the Dashboard): the planner highlights that
// meal row for today, then clears it.
type ViewStore = {
  viewedDay: Day;
  setViewedDay: (day: Day) => void;
  focusSlot: Slot | null;
  setFocusSlot: (slot: Slot | null) => void;
};

export const useViewStore = create<ViewStore>()((set) => ({
  viewedDay: today,
  setViewedDay: (viewedDay) => set({ viewedDay }),
  focusSlot: null,
  setFocusSlot: (focusSlot) => set({ focusSlot }),
}));
