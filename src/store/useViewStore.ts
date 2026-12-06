import { create } from "zustand";
import type { Day } from "../types";
import { today } from "../nutrition";

// Which day the planner shows in its side panel. It lives in a store (and not in the Planner's own
// state) so that another page can set it before opening the planner: "Add to planner" in the
// Explorer picks a day, and the planner then opens on that day. Not saved: it is only a view.
type ViewStore = {
  viewedDay: Day;
  setViewedDay: (day: Day) => void;
};

export const useViewStore = create<ViewStore>()((set) => ({
  viewedDay: today,
  setViewedDay: (viewedDay) => set({ viewedDay }),
}));
