import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  clipRect,
  combineSelection,
  itemInSelectionArea,
  modeFromEvent,
  rectFromPoints,
  type Point,
  type Rect,
} from "./geometry.ts";
import { useSelectionStore } from "../store/useSelectionStore.ts";

const CLICK_DISTANCE = 4; // a drag shorter than this (in px) counts as a plain click

export type SelectTool = "rectangle" | "lasso";

// Rubber-band (F4) and lasso (F5) selection, with the Shift / Alt / Ctrl modifiers (F6).
// Drag on empty space: a rectangle, or a free-hand path, selects the items it touches.
//
// Where the state lives:
//  - `gesture` (a ref): the in-progress data that nobody needs to draw: pointer id, start point,
//    the lasso's points, the selection from before the gesture, whether it moved far enough.
//  - `band`, `lassoPath` and `previewIds` (local state): what the screen must show WHILE dragging,
//    so the rectangle / path and the "preview" outlines re-render. Nothing is written to a store
//    until pointerup.
// Where it commits: on pointerup, once, with useSelectionStore.select(...). Escape or pointercancel
// throw the gesture away, and because the store was never touched, the old selection is kept.
export function useSelectionGesture(
  viewportRef: React.RefObject<HTMLElement | null>,
  tool: SelectTool,
) {
  const [band, setBand] = useState<Rect | null>(null); // rectangle, relative to the viewport
  const [lassoPath, setLassoPath] = useState<Point[]>([]); // path, relative to the viewport
  const [previewIds, setPreviewIds] = useState<string[]>([]);
  const toolRef = useRef(tool); // the tool chosen when the gesture starts is the one it keeps
  toolRef.current = tool;
  const gesture = useRef<{
    pointerId: number;
    tool: SelectTool;
    startX: number;
    startY: number;
    path: Point[]; // lasso points in SCREEN coordinates
    previous: string[]; // the selection from before the gesture
    moved: boolean;
    hits: string[];
    element: HTMLElement;
  } | null>(null);

  const reset = (releaseCapture = false) => {
    const active = gesture.current;
    gesture.current = null;
    if (
      releaseCapture &&
      active?.element.hasPointerCapture(active.pointerId)
    ) {
      active.element.releasePointerCapture(active.pointerId);
    }
    setBand(null);
    setLassoPath([]);
    setPreviewIds([]);
  };

  // Escape cancels the drag. It is registered in the capture phase and marks the event as handled,
  // so the Planner's own Escape shortcut (which clears the selection) leaves it alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !gesture.current) return;
      e.preventDefault();
      reset(true);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // The ids of the items (cards or summary rows) that the gesture touches.
  // Everything is in screen coordinates (getBoundingClientRect), so any zoom or pan works.
  const itemsTouching = (g: NonNullable<typeof gesture.current>, x: number, y: number): string[] => {
    const hits: string[] = [];
    const rect = rectFromPoints(g.startX, g.startY, x, y);
    viewportRef.current?.querySelectorAll<HTMLElement>("[data-item-id]").forEach((el) => {
      // Only the VISIBLE part of a card counts: a card scrolled out of its cell is not selectable.
      const cellBox = el.closest("[data-cell]")?.getBoundingClientRect();
      const box = cellBox ? clipRect(el.getBoundingClientRect(), cellBox) : el.getBoundingClientRect();
      if (box && itemInSelectionArea(box, g.tool, rect, g.path)) hits.push(el.dataset.itemId!);
    });
    return hits;
  };

  const begin = (e: PointerEvent<HTMLElement>): boolean => {
    if (e.button !== 0) return false;
    // Only EMPTY space starts it: buttons (items, day names, "+N more") keep their own behaviour.
    const target = e.target as HTMLElement;
    if (target.closest("button, [data-item-id]")) return false;
    // A press on a cell's scrollbar drags the scrollbar, it doesn't start a selection.
    if (target.classList.contains("cell-scroll") && e.nativeEvent.offsetX >= target.clientWidth) {
      return false;
    }
    e.preventDefault(); // otherwise the browser highlights page text, which breaks the next drag
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      pointerId: e.pointerId,
      tool: toolRef.current,
      startX: e.clientX,
      startY: e.clientY,
      path: [{ x: e.clientX, y: e.clientY }],
      previous: useSelectionStore.getState().selectedIds,
      moved: false,
      hits: [],
      element: e.currentTarget,
    };
    return true;
  };

  const move = (e: PointerEvent<HTMLElement>): boolean => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return false;
    if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < CLICK_DISTANCE) return true;
    g.moved = true;
    g.path.push({ x: e.clientX, y: e.clientY });
    g.hits = itemsTouching(g, e.clientX, e.clientY);
    setPreviewIds(g.hits); // LIVE preview
    const box = viewportRef.current!.getBoundingClientRect();
    if (g.tool === "rectangle") {
      const screen = rectFromPoints(g.startX, g.startY, e.clientX, e.clientY);
      setBand({
        left: screen.left - box.left,
        top: screen.top - box.top,
        right: screen.right - box.left,
        bottom: screen.bottom - box.top,
      });
    } else {
      setLassoPath(g.path.map((p) => ({ x: p.x - box.left, y: p.y - box.top })));
    }
    return true;
  };

  const end = (e: PointerEvent<HTMLElement>): boolean => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return false;
    const { select, clear } = useSelectionStore.getState();
    const mode = modeFromEvent(e); // the modifiers held at the moment of release
    const moved =
      g.moved || Math.hypot(e.clientX - g.startX, e.clientY - g.startY) >= CLICK_DISTANCE;
    if (moved) {
      g.moved = true;
      const last = g.path[g.path.length - 1];
      if (!last || last.x !== e.clientX || last.y !== e.clientY) {
        g.path.push({ x: e.clientX, y: e.clientY });
      }
      g.hits = itemsTouching(g, e.clientX, e.clientY);
      // COMMIT: replace, add, subtract or invert, applied to the selection from before the gesture.
      select(combineSelection(g.previous, g.hits, mode), "replace");
    } else if (mode === "replace") {
      clear(); // a tiny drag is a click on empty space
    }
    reset();
    return true;
  };

  const cancel = (e: PointerEvent<HTMLElement>): boolean => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return false;
    reset(true); // the old selection was never touched
    return true;
  };

  return { band, lassoPath, previewIds, begin, move, end, cancel, isActive: () => gesture.current !== null };
}
