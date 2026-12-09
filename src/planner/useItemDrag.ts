import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Day, PlannedItem, Slot } from "../types";
import { usePlanStore } from "../store/usePlanStore.ts";
import { useSelectionStore } from "../store/useSelectionStore.ts";
import { namesOf } from "./describe";
import { duplicatedLabel, movedLabel } from "./labels.ts";

const DRAG_DISTANCE = 4; // moving less than this (in px) is still a click
type AutoScroll = { update: (x: number, y: number) => void; stop: () => void };

const DAYS: Day[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOTS: Slot[] = ["breakfast", "lunch", "dinner", "snack"];

// "Mon-lunch" (the data-cell attribute of a cell) -> its day and slot.
export function parseCellKey(key: string | undefined): { day: Day; slot: Slot; key: string } | null {
  const [day, slot] = (key ?? "").split("-");
  if (!DAYS.includes(day as Day) || !SLOTS.includes(slot as Slot)) return null;
  return { day: day as Day, slot: slot as Slot, key: `${day}-${slot}` };
}

// The cell under a screen point. elementFromPoint answers for what is DRAWN there, so it works at
// any zoom and pan.
export function cellAt(x: number, y: number) {
  return parseCellKey(document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-cell]")?.dataset.cell);
}

// Where in a cell the dragged items would be inserted: the number of the cell's OTHER items that
// sit above the pointer (cards scrolled out of view count by where they are). The dragged items
// themselves are left out of the count: if the pointer is below every card, the drop goes to the end.
export function insertionIndex(cell: { day: Day; slot: Slot; key: string }, y: number, ids: string[]) {
  const drawn = [
    ...document.querySelectorAll<HTMLElement>(`[data-cell="${cell.key}"] [data-item-id]`),
  ].filter((el) => !ids.includes(el.dataset.itemId!));
  const above = drawn.filter((el) => {
    const box = el.getBoundingClientRect();
    return box.top + box.height / 2 < y;
  }).length;
  const total = usePlanStore
    .getState()
    .items.filter((i) => i.day === cell.day && i.slot === cell.slot && !ids.includes(i.id)).length;
  return above === drawn.length ? total : above;
}

export type DragView = {
  x: number; // pointer position, for the ghost
  y: number;
  count: number; // how many items are being dragged
  copy: boolean; // Alt/Option held: drop makes copies
  cellKey: string | null; // the cell under the pointer, highlighted as the target
  index: number | null; // where in that cell the items would land (the insertion line)
};

// Moves planned items with our own pointer events (F2 single, F11 group).
//
// Where the state lives:
//  - `gesture` (a ref): pointer id, start point, which items travel, whether the drag has begun.
//  - `view` (local state): what the screen draws while dragging: the ghost and the target cell.
// Where it commits: on pointerup, ONE call to moveItems or duplicateItems of the plan store, which
// is one undo step. Escape, pointercancel, or dropping outside a cell change nothing.
export function useItemDrag({
  isPanKey,
  onDropped,
  autoScroll,
}: {
  isPanKey: () => boolean; // Space held: the grid is being panned, not the item dragged
  onDropped: (day: Day) => void;
  autoScroll: AutoScroll;
}) {
  const [view, setView] = useState<DragView | null>(null);
  const [draggedIds, setDraggedIds] = useState<string[]>([]);
  const gesture = useRef<{
    pointerId: number;
    itemId: string;
    startX: number;
    startY: number;
    active: boolean; // moved far enough to be a drag rather than a click
    cancelled: boolean; // Escape was pressed: ignore the rest of the gesture
    ids: string[];
  } | null>(null);
  const justDragged = useRef(false); // the click that follows a drag must not select anything
  const last = useRef({ x: 0, y: 0, copy: false }); // the latest pointer state, for scroll refreshes

  const finish = (wasDrag: boolean) => {
    autoScroll.stop();
    gesture.current = null;
    setView(null);
    setDraggedIds([]);
    if (wasDrag) {
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0); // the click fires right after pointerup
    }
  };

  // Escape cancels (capture phase + preventDefault, like the other gestures).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = gesture.current;
      if (e.key !== "Escape" || !g || !g.active || g.cancelled) return;
      e.preventDefault();
      g.cancelled = true; // the pointerup that follows will end the gesture quietly
      autoScroll.stop();
      setView(null);
      setDraggedIds([]);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // A cell scrolling during a drag (auto-scroll or the wheel) moves the cards under the pointer.
  useEffect(() => {
    const onScroll = () => {
      const g = gesture.current;
      if (g && g.active && !g.cancelled) refreshView(g.ids);
    };
    document.addEventListener("scroll", onScroll, true); // scroll doesn't bubble: use capture
    return () => document.removeEventListener("scroll", onScroll, true);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLElement>, item: PlannedItem) => {
    if (e.button !== 0 || isPanKey()) return; // left button only; Space+drag is a pan
    e.currentTarget.setPointerCapture(e.pointerId); // keep receiving events outside the item
    // Dragging a selected item takes the whole selection; an unselected one travels alone.
    const selected = useSelectionStore.getState().selectedIds;
    const ids = selected.includes(item.id) ? selected : [item.id];
    gesture.current = {
      pointerId: e.pointerId,
      itemId: item.id,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      cancelled: false,
      ids,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId || g.cancelled) return;
    if (!g.active) {
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < DRAG_DISTANCE) return;
      g.active = true;
      setDraggedIds(g.ids);
    }
    autoScroll.update(e.clientX, e.clientY);
    last.current = { x: e.clientX, y: e.clientY, copy: e.altKey };
    refreshView(g.ids);
  };

  // Where the pointer is now: the target cell and the insertion line. Also called when a cell
  // scrolls under a still pointer, so the line follows the content.
  const refreshView = (ids: string[]) => {
    const { x, y, copy } = last.current;
    const cell = cellAt(x, y);
    setView({
      x,
      y,
      count: ids.length,
      copy,
      cellKey: cell?.key ?? null,
      index: cell ? insertionIndex(cell, y, ids) : null,
    });
  };

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const target = g.active && !g.cancelled ? cellAt(e.clientX, e.clientY) : null;
    if (target) {
      const plan = usePlanStore.getState();
      // COMMIT: one store action = one undo step. Alt/Option at the drop copies instead of moving.
      const index = insertionIndex(target, e.clientY, g.ids); // where the insertion line was
      const names = namesOf(g.ids); // for the history label
      if (e.altKey) {
        plan.duplicateItems(g.ids, target.day, target.slot, index, duplicatedLabel(names, target.day, target.slot));
      } else {
        plan.moveItems(g.ids, target.day, target.slot, index, movedLabel(names, target.day, target.slot));
      }
      onDropped(target.day);
    }
    finish(g.active); // outside every cell, or cancelled: nothing was changed
  };

  const onPointerCancel = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    finish(false);
  };

  return {
    view,
    draggedIds,
    // Spread these onto each planned item (see itemProps in the Planner).
    handlersFor: (item: PlannedItem) => ({
      onPointerDown: (e: PointerEvent<HTMLElement>) => onPointerDown(e, item),
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    }),
    // Called by the item's onClick: true once for the click that ends a drag.
    consumeClick: () => {
      const was = justDragged.current;
      justDragged.current = false;
      return was;
    },
  };
}
