import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { PlannedItem } from "../types";

export const MIN_PORTION_GRAMS = 10;
export const MAX_PORTION_GRAMS = 1000;
export const PORTION_STEP_GRAMS = 10;
export const PIXELS_PER_PORTION_STEP = 8;
const DRAG_THRESHOLD = 4;

export type PortionResizePreview = {
  itemId: string;
  grams: number;
  x: number;
  y: number;
};

type Gesture = {
  pointerId: number;
  itemId: string;
  startGrams: number;
  startY: number;
  name: string;
  element: HTMLElement;
};

type CommitPortion = (itemId: string, from: number, to: number, name: string) => void;

export function clampPortion(grams: number) {
  return Math.min(MAX_PORTION_GRAMS, Math.max(MIN_PORTION_GRAMS, grams));
}

export function portionFromDrag(startGrams: number, deltaY: number) {
  const steps = Math.round(-deltaY / PIXELS_PER_PORTION_STEP);
  return clampPortion(startGrams + steps * PORTION_STEP_GRAMS);
}

export function usePortionResize(commit: CommitPortion) {
  const [preview, setPreview] = useState<PortionResizePreview | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const commitRef = useRef(commit);
  commitRef.current = commit;

  const clearGesture = (releaseCapture: boolean) => {
    const active = gesture.current;
    gesture.current = null;
    setPreview(null);
    if (releaseCapture && active?.element.hasPointerCapture(active.pointerId)) {
      active.element.releasePointerCapture(active.pointerId);
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !gesture.current) return;
      event.preventDefault();
      clearGesture(true);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      clearGesture(true);
    };
  }, []);

  const begin = (event: PointerEvent<HTMLElement>, item: PlannedItem, name: string) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointerId: event.pointerId,
      itemId: item.id,
      startGrams: item.grams,
      startY: event.clientY,
      name,
      element: event.currentTarget,
    };
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - active.startY;
    if (Math.abs(deltaY) < DRAG_THRESHOLD) return;
    setPreview({
      itemId: active.itemId,
      grams: portionFromDrag(active.startGrams, deltaY),
      x: event.clientX,
      y: event.clientY,
    });
  };

  const end = (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - active.startY;
    if (Math.abs(deltaY) >= DRAG_THRESHOLD) {
      const grams = portionFromDrag(active.startGrams, deltaY);
      if (grams !== active.startGrams) {
        commitRef.current(active.itemId, active.startGrams, grams, active.name);
      }
    }
    clearGesture(false);
  };

  const cancel = (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    clearGesture(false);
  };

  const adjust = (item: PlannedItem, name: string, grams: number) => {
    const next = clampPortion(grams);
    if (next !== item.grams) commitRef.current(item.id, item.grams, next, name);
  };

  return { preview, begin, move, end, cancel, adjust };
}
