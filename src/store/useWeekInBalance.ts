import { days, totals } from "../nutrition";
import { usePlanStore } from "./usePlanStore";
import { useTargets } from "./useTargets";
import { weekInBalance } from "../balance";

// True when all 7 days of the plan are within ±10% of the daily calorie goal.
// It recomputes whenever the plan or the goals change, because both are subscribed to here.
export function useWeekInBalance(): boolean {
  const items = usePlanStore((s) => s.items);
  const targets = useTargets();
  const daily = days.map((day) => totals(items.filter((item) => item.day === day.id)).kcal);
  return weekInBalance(daily, targets?.kcal);
}
