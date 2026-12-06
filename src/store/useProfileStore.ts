import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Profile } from "../types";
import type { Targets } from "../nutrition";

type ProfileStore = {
  profile: Profile | null; // null until setup is completed
  // The user's own daily goals. When set, they replace the calculated ones (see useTargets).
  // null = use the recommended goals worked out from the profile.
  customTargets: Targets | null;
  setProfile: (profile: Profile) => void;
  setCustomTargets: (targets: Targets) => void;
  resetCustomTargets: () => void; // "Reset to recommended"
  clearProfile: () => void;
};

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set) => ({
      profile: null,
      customTargets: null,
      setProfile: (profile) => set({ profile }),
      setCustomTargets: (customTargets) => set({ customTargets }),
      resetCustomTargets: () => set({ customTargets: null }),
      clearProfile: () => set({ profile: null, customTargets: null }),
    }),
    { name: "mealora-profile-store" }, // localStorage key
  ),
);
