import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Day } from "../types";
import { usePlanStore } from "../store/usePlanStore";
import { useViewStore } from "../store/useViewStore";
import { useMealsStore } from "../store/useMealsStore";
import { findFood } from "../nutrition";
import { addedLabel, addedMealLabel } from "./labels";
import { cellAt } from "./useItemDrag";

const DRAG_DISTANCE = 4;
type AutoScroll = { update: (x: number, y: number) => void; stop: () => void };

export type PaletteDragItem =
  | { kind: "food"; id: string; name: string; detail: string }
  | { kind: "meal"; id: string; name: string; detail: string };

export type PaletteDragView = {
  x: number;
  y: number;
  name: string;
  detail: string;
  cellKey: string | null;
  valid: boolean;
};

export function usePaletteDrag(autoScroll: AutoScroll) {
  const [view, setView] = useState<PaletteDragView | null>(null);
  const gesture = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
    cancelled: boolean;
    item: PaletteDragItem;
  } | null>(null);

  const cancel = () => {
    autoScroll.stop();
    if (gesture.current) gesture.current.cancelled = true;
    setView(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !gesture.current?.active) return;
      event.preventDefault();
      cancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const begin = (
    event: PointerEvent<HTMLElement>,
    item: PaletteDragItem,
  ) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      cancelled: false,
      item,
    };
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId || drag.cancelled) return;
    if (
      !drag.active &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_DISTANCE
    ) {
      return;
    }
    drag.active = true;
    autoScroll.update(event.clientX, event.clientY);
    const target = cellAt(event.clientX, event.clientY);
    setView({
      x: event.clientX,
      y: event.clientY,
      name: drag.item.name,
      detail: drag.item.detail,
      cellKey: target?.key ?? null,
      valid: target !== null,
    });
  };

  const end = (event: PointerEvent<HTMLElement>) => {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    autoScroll.stop();
    if (drag.active && !drag.cancelled) {
      const target = cellAt(event.clientX, event.clientY);
      if (target) {
        const plan = usePlanStore.getState();
        if (drag.item.kind === "food") {
          const food = findFood(drag.item.id);
          if (food) {
            // COMMIT: one addItem call creates exactly one undo/redo history entry.
            plan.addItem(
              target.day,
              target.slot,
              food.id,
              food.servingGrams,
              addedLabel(food.name, target.day, target.slot),
            );
            useViewStore.getState().setViewedDay(target.day);
          }
        } else {
          const meal = useMealsStore.getState().meals.find((entry) => entry.id === drag.item.id);
          if (meal) {
            // COMMIT: addItems applies every ingredient in a single plan-store update.
            plan.addItems(
              target.day,
              target.slot,
              meal.ingredients,
              addedMealLabel(meal.name, target.day, target.slot),
            );
            useViewStore.getState().setViewedDay(target.day);
          }
        }
      }
    }
    gesture.current = null;
    setView(null);
  };

  const cancelPointer = (event: PointerEvent<HTMLElement>) => {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    autoScroll.stop();
    gesture.current = null;
    setView(null);
  };

  return {
    view,
    begin,
    move,
    end,
    cancelPointer,
  };
}
