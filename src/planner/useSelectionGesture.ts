import { useEffect, useRef, useState, type PointerEvent } from "react";
import { rectFromPoints, rectsIntersect, type Rect } from "./geometry.ts";
import { useSelectionStore } from "../store/useSelectionStore.ts";

const CLICK_DISTANCE = 4; // a drag shorter than this (in px) counts as a plain click

// Rubber-band selection (F4): drag on empty space to draw a rectangle and select what it touches.
//
// Where the state lives:
//  - `gesture` (a ref): the in-progress data that nobody needs to draw: pointer id, start point,
//    the selection from before the gesture, whether it moved far enough.
//  - `band` and `previewIds` (local state): what the screen must show WHILE dragging, so the
//    rectangle and the "preview" outlines re-render. Nothing is written to a store until pointerup.
// Where it commits: on pointerup, once, with useSelectionStore.select(...). Escape or pointercancel
// throw the gesture away, and because the store was never touched, the old selection is kept.
export function useSelectionGesture(viewportRef: React.RefObject<HTMLElement | null>) {
  const [band, setBand] = useState<Rect | null>(null); // relative to the viewport, for drawing
  const [previewIds, setPreviewIds] = useState<string[]>([]);
  const gesture = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
    hits: string[];
  } | null>(null);

  const reset = () => {
    gesture.current = null;
    setBand(null);
    setPreviewIds([]);
  };

  // Escape cancels the drag. It is registered in the capture phase and marks the event as handled,
  // so the Planner's own Escape shortcut (which clears the selection) leaves it alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !gesture.current) return;
      e.preventDefault();
      reset();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // The ids of the items (cards or summary rows) that the screen rectangle touches.
  const itemsTouching = (rect: Rect): string[] => {
    const hits: string[] = [];
    viewportRef.current?.querySelectorAll<HTMLElement>("[data-item-id]").forEach((el) => {
      if (rectsIntersect(rect, el.getBoundingClientRect())) hits.push(el.dataset.itemId!);
    });
    return hits;
  };

  const begin = (e: PointerEvent<HTMLElement>): boolean => {
    if (e.button !== 0) return false;
    // Only EMPTY space starts it: buttons (items, day names, "+N more") keep their own behaviour.
    if ((e.target as HTMLElement).closest("button, [data-item-id]")) return false;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false, hits: [] };
    return true;
  };

  const move = (e: PointerEvent<HTMLElement>): boolean => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return false;
    if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < CLICK_DISTANCE) return true;
    g.moved = true;
    const screen = rectFromPoints(g.startX, g.startY, e.clientX, e.clientY);
    g.hits = itemsTouching(screen);
    setPreviewIds(g.hits); // LIVE preview
    const box = viewportRef.current!.getBoundingClientRect();
    setBand({
      left: screen.left - box.left,
      top: screen.top - box.top,
      right: screen.right - box.left,
      bottom: screen.bottom - box.top,
    });
    return true;
  };

  const end = (e: PointerEvent<HTMLElement>): boolean => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return false;
    const { select, clear } = useSelectionStore.getState();
    if (g.moved) select(g.hits, "replace"); // COMMIT the selection
    else clear(); // a tiny drag is a click on empty space
    reset();
    return true;
  };

  const cancel = (e: PointerEvent<HTMLElement>): boolean => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return false;
    reset(); // the old selection was never touched
    return true;
  };

  return { band, previewIds, begin, move, end, cancel, isActive: () => gesture.current !== null };
}
