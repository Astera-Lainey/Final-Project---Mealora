import { calculateTargets } from "../nutrition";
import { useProfileStore } from "./useProfileStore";

// The goals to use everywhere: the user's own (customTargets) if they set them, otherwise the ones
// calculated from the profile. Nothing is copied into a second place, so they can't go stale.
export function useTargets() {
  const profile = useProfileStore((s) => s.profile);
  const custom = useProfileStore((s) => s.customTargets);
  return custom ?? (profile && calculateTargets(profile));
}
