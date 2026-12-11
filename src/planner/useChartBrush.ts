// Brushing the weekly chart with our own pointer events: dragging across days selects their items
// in the planner. The range being dragged is local state; the selection store is written on pointerup.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useSelectionStore, type PlannerHover } from "../store/useSelectionStore.ts";
import type { Day, PlannedItem } from "../types.ts";

export function chartDayRange(start: Day, end: Day, orderedDays: readonly Day[]) {
  const startIndex = orderedDays.indexOf(start);
  const endIndex = orderedDays.indexOf(end);
  if (startIndex < 0 || endIndex < 0) return [];
  return orderedDays.slice(Math.min(startIndex, endIndex), Math.max(startIndex, endIndex) + 1);
}

export function itemIdsForChartDays(items: readonly PlannedItem[], selectedDays: readonly Day[]) {
  return items.filter((item) => selectedDays.includes(item.day)).map((item) => item.id);
}

function dayAtPoint(x: number, y: number, plot: HTMLElement, orderedDays: readonly Day[]): Day | null {
  const dayElement = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-chart-day]");
  if (dayElement && plot.contains(dayElement)) {
    const day = orderedDays.find((entry) => entry === dayElement.dataset.chartDay);
    if (day) return day;
  }

  const dayButtons = [...plot.querySelectorAll<HTMLElement>("[data-chart-day]")];
  if (!dayButtons.length) return null;
  const nearest = dayButtons.reduce((best, button) => {
    const rect = button.getBoundingClientRect();
    return Math.abs(x - (rect.left + rect.right) / 2) < best.distance
      ? { button, distance: Math.abs(x - (rect.left + rect.right) / 2) }
      : best;
  }, { button: dayButtons[0], distance: Number.POSITIVE_INFINITY });
  const day = nearest.button.dataset.chartDay;
  return orderedDays.find((entry) => entry === day) ?? null;
}

export function useChartBrush(items: PlannedItem[], orderedDays: readonly Day[]) {
  const [previewDays, setPreviewDays] = useState<Day[]>([]);
  const [active, setActive] = useState(false);
  const gesture = useRef<{
    pointerId: number;
    start: Day;
    end: Day;
    captureTarget: HTMLElement;
    previousHover: PlannerHover | null;
  } | null>(null);

  const reset = (restoreHover = false) => {
    if (restoreHover && gesture.current) {
      useSelectionStore.getState().setHover(gesture.current.previousHover);
    }
    gesture.current = null;
    setActive(false);
    setPreviewDays([]);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const current = gesture.current;
      if (event.key !== "Escape" || !current) return;
      event.preventDefault();
      if (current.captureTarget.hasPointerCapture(current.pointerId)) {
        current.captureTarget.releasePointerCapture(current.pointerId);
      }
      reset(true);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const updatePreview = (start: Day, end: Day) => {
    const range = chartDayRange(start, end, orderedDays);
    setPreviewDays(range);
    useSelectionStore.getState().setHover({ day: end });
  };

  const begin = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || gesture.current) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-chart-day]");
    const start = target?.dataset.chartDay;
    const startDay = orderedDays.find((day) => day === start);
    if (!startDay) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointerId: event.pointerId,
      start: startDay,
      end: startDay,
      captureTarget: event.currentTarget,
      previousHover: useSelectionStore.getState().hover,
    };
    setActive(true);
    updatePreview(startDay, startDay);
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const end = dayAtPoint(event.clientX, event.clientY, current.captureTarget, orderedDays);
    if (!end) return;
    current.end = end;
    updatePreview(current.start, end);
  };

  const end = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const finalDay = dayAtPoint(event.clientX, event.clientY, current.captureTarget, orderedDays) ?? current.end;
    const selectedDays = chartDayRange(current.start, finalDay, orderedDays);
    const selectedIds = itemIdsForChartDays(items, selectedDays);
    useSelectionStore.getState().select(selectedIds, "replace");
    updatePreview(current.start, finalDay);
    reset();
  };

  const cancel = (event: PointerEvent<HTMLElement>) => {
    if (gesture.current?.pointerId !== event.pointerId) return;
    reset(true);
  };

  return { active, previewDays, begin, move, end, cancel };
}
