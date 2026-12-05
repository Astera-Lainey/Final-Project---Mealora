import { calculateTargets } from "../nutrition";
import { useProfileStore } from "./useProfileStore";

// Targets are worked out from the profile when needed rather than stored, so they can't go stale.
export function useTargets() {
  const profile = useProfileStore((s) => s.profile);
  return profile && calculateTargets(profile);
}
