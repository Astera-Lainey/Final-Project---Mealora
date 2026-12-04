import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Profile } from "../types";

type ProfileStore = {
  profile: Profile | null; // null until setup is completed
  setProfile: (profile: Profile) => void;
  clearProfile: () => void;
};

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set) => ({
      profile: null,
      setProfile: (profile) => set({ profile }),
      clearProfile: () => set({ profile: null }),
    }),
    { name: "mealora-profile-store" }, // localStorage key
  ),
);
