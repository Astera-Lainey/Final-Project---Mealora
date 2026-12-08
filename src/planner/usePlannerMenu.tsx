import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import type { Day, Slot } from "../types";
import { ContextMenu, type MenuItem } from "../components/ContextMenu";
import { usePlanStore } from "../store/usePlanStore";
import { useMealsStore } from "../store/useMealsStore";
import { useSelectionStore } from "../store/useSelectionStore";
import { days, findFood, slots } from "../nutrition";
import { cellAt, parseCellKey } from "./useItemDrag";
import { namesOf, nameOfFood } from "./describe";
import {
  addedLabel,
  addedMealLabel,
  addedOneMoreLabel,
  clearedLabel,
  duplicatedLabel,
  pastedLabel,
  removedLabel,
} from "./labels";

type Copied = { foodId: string; grams: number; slot: Slot };

// The context menu (right-click) and the clipboard (Ctrl+C / Ctrl+V) of the planner (F22).
//
// Where the state lives: the open menu (`menu`) is local state, because it only exists on screen;
// the clipboard is a ref plus a copy in state (the state makes the "Paste" item enable itself).
// Neither is a store: they are not part of the plan. Everything the menu DOES goes through the
// plan store's actions, each one undo step.
export function usePlannerMenu({
  viewedDay,
  setEditingId,
  setViewedDay,
}: {
  viewedDay: Day;
  setEditingId: (id: string) => void;
  setViewedDay: (day: Day) => void;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const [hasClipboard, setHasClipboard] = useState(false);
  const clipboard = useRef<Copied[]>([]);
  const pointer = useRef<{ x: number; y: number } | null>(null); // where the pointer last was
  const viewed = useRef(viewedDay);
  viewed.current = viewedDay;

  useEffect(() => {
    const onMove = (e: PointerEvent) => (pointer.current = { x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);

  // Ctrl/Cmd+C: remember the selected items. Returns false when nothing is selected.
  const copySelection = useCallback((): boolean => {
    const ids = useSelectionStore.getState().selectedIds;
    const copied = usePlanStore
      .getState()
      .items.filter((item) => ids.includes(item.id))
      .map(({ foodId, grams, slot }) => ({ foodId, grams, slot }));
    if (copied.length === 0) return false;
    clipboard.current = copied;
    setHasClipboard(true);
    return true;
  }, []);

  // Ctrl/Cmd+V, or "Paste" in a cell's menu. Goes into the given cell; otherwise into the cell under
  // the pointer; otherwise into the viewed day, in the slot of the first copied item.
  // One addItems call = one undo step, and the usual merge rule applies.
  const paste = useCallback(
    (cell?: { day: Day; slot: Slot }): boolean => {
      const copied = clipboard.current;
      if (copied.length === 0) return false;
      const under = pointer.current && cellAt(pointer.current.x, pointer.current.y);
      const target = cell ?? under ?? { day: viewed.current, slot: copied[0].slot };
      usePlanStore.getState().addItems(
        target.day,
        target.slot,
        copied.map(({ foodId, grams }) => ({ foodId, grams })),
        pastedLabel(copied.map((c) => nameOfFood(c.foodId)), target.day, target.slot),
      );
      setViewedDay(target.day);
      return true;
    },
    [setViewedDay],
  );

  // Right-click on an item (or a selection), or on a cell.
  const onContextMenu = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    const paletteFoodId = target.closest<HTMLElement>("[data-palette-food-id]")?.dataset.paletteFoodId;
    const paletteMealId = target.closest<HTMLElement>("[data-palette-meal-id]")?.dataset.paletteMealId;
    const itemId = target.closest<HTMLElement>("[data-item-id]")?.dataset.itemId;
    const cell = parseCellKey(target.closest<HTMLElement>("[data-cell]")?.dataset.cell);
    const plan = usePlanStore.getState();

    if (paletteFoodId) {
      const food = findFood(paletteFoodId);
      if (!food) return;
      setMenu({
        x: e.clientX,
        y: e.clientY,
        items: days.map((day) => ({
          label: day.name,
          submenu: slots.map((slot) => ({
            label: slot.label,
            onSelect: () => {
              plan.addItem(
                day.id,
                slot.id,
                food.id,
                food.servingGrams,
                addedLabel(food.name, day.id, slot.id),
              );
              setViewedDay(day.id);
            },
          })),
        })),
      });
    } else if (paletteMealId) {
      const meal = useMealsStore.getState().meals.find((entry) => entry.id === paletteMealId);
      if (!meal) return;
      setMenu({
        x: e.clientX,
        y: e.clientY,
        items: days.map((day) => ({
          label: day.name,
          submenu: slots.map((slot) => ({
            label: slot.label,
            onSelect: () => {
              plan.addItems(
                day.id,
                slot.id,
                meal.ingredients,
                addedMealLabel(meal.name, day.id, slot.id),
              );
              setViewedDay(day.id);
            },
          })),
        })),
      });
    } else if (itemId) {
      const planned = plan.items.find((item) => item.id === itemId);
      const food = planned && findFood(planned.foodId);
      if (!planned || !food) return;
      // Right-clicking an item outside the selection selects it, like most apps do.
      const selection = useSelectionStore.getState();
      if (!selection.selectedIds.includes(itemId)) selection.select([itemId], "replace");
      const ids = useSelectionStore.getState().selectedIds;
      const many = ids.length > 1;
      setMenu({
        x: e.clientX,
        y: e.clientY,
        items: [
          { label: "Edit portion", onSelect: () => setEditingId(itemId) },
          {
            label: "Add one more", // one more serving of the clicked item
            onSelect: () =>
              plan.addItem(
                planned.day,
                planned.slot,
                planned.foodId,
                food.servingGrams,
                addedOneMoreLabel(nameOfFood(planned.foodId), planned.day, planned.slot),
              ),
          },
          {
            label: "Duplicate to…",
            submenu: days.map((day) => ({
              label: day.name,
              onSelect: () => {
                // Each copy keeps its own slot.
                plan.duplicateItems(ids, day.id, "same", undefined, duplicatedLabel(namesOf(ids), day.id, "same"));
                setViewedDay(day.id);
              },
            })),
          },
          {
            label: many ? `Delete ${ids.length} items` : "Delete",
            onSelect: () => plan.removeItems(ids, removedLabel(namesOf(ids))),
          },
        ],
      });
    } else if (cell) {
      const inCell = plan.items.filter((item) => item.day === cell.day && item.slot === cell.slot);
      setMenu({
        x: e.clientX,
        y: e.clientY,
        items: [
          { label: "Paste", disabled: clipboard.current.length === 0, onSelect: () => paste(cell) },
          {
            label: "Clear cell",
            disabled: inCell.length === 0,
            onSelect: () =>
              plan.removeItems(
                inCell.map((item) => item.id),
                clearedLabel(cell.day, cell.slot),
              ),
          },
        ],
      });
    } else {
      return; // not an item or a cell: leave the browser's own menu alone
    }
    e.preventDefault(); // replace the browser's context menu
  };

  return {
    onContextMenu,
    copySelection,
    paste,
    hasClipboard,
    element: menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} close={closeMenu} />,
  };
}
