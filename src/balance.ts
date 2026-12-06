// "Is my week in balance?": the rule behind the completion banner. Pure, so it can be tested.

// A day counts as in balance when its calories are within this share of the target (±10%).
export const BALANCE_TOLERANCE = 0.1;

export function dayInBalance(kcal: number, target: number): boolean {
  if (!(target > 0)) return false; // no target to compare with
  // The tiny extra stops a day exactly on the edge (say 1980 of 2200) failing from rounding.
  return Math.abs(kcal - target) <= target * BALANCE_TOLERANCE + 1e-9;
}

// The whole week is in balance when ALL 7 days are. An empty day (0 kcal) is far from any target.
export function weekInBalance(dailyKcal: number[], target: number | undefined): boolean {
  if (target === undefined) return false;
  return dailyKcal.length === 7 && dailyKcal.every((kcal) => dayInBalance(kcal, target));
}
