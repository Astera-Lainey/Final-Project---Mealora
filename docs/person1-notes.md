# Person 1: feature notes for the defense

Each section answers the same questions: **where is the code**, **how does it work**, **where does the
transient state live**, **where does it commit**, **what re-renders**, and **does it use our own pointer events**.

The rule behind every gesture: while the pointer is down, the state of the gesture stays in a `useRef` or in
local `useState` (never in a store). The plan or selection store is written **once, on pointerup**, as **one undo
step**. `Escape` and `pointercancel` throw the gesture away and leave the plan unchanged.

Own pointer logic means `pointerdown` / `pointermove` / `pointerup` with `setPointerCapture`, plus `pointercancel`.
No drag-and-drop library, and no HTML5 drag-and-drop, for the features below. (The food tray still uses HTML5
drag-and-drop to drop foods into the grid; that is Person 2's area.)

> Not tested in a real browser: everything below passes `tsc`, `npm test` (66 tests) and `npm run build`, and the
> pure maths and the store actions are unit-tested. The gestures themselves still need a manual run in the browser.

## F13 Pan and zoom (Level 1), own pointer events for the pan

- **Code:** `src/planner/usePanZoom.ts`, the maths in `src/planner/geometry.ts` (`zoomAround`, `clamp`), the viewport
  and canvas in `src/pages/Planner.tsx`, styles at the end of `src/index.css`.
- **How:** the grid is inside `.calendar-canvas`, which has `transform: translate(x, y) scale(zoom)` (origin top-left).
  Ctrl/Cmd + wheel zooms around the pointer (50% to 200%): the point of the content under the pointer is kept fixed.
  The wheel listener is added with `{ passive: false }` so `preventDefault()` can stop the browser's page zoom.
  Pan = Space + drag or middle-button drag. Toolbar: −, the zoom %, +, Reset view. Key `0` resets.
- **Transient state:** `view` is local `useState` of the Planner (via the hook); the pan's start point is a ref.
  It stays local because it only describes how the grid is drawn: it is not saved, not undoable, not shared.
  (If a minimap needs it later, it can move into a small UI store.)
- **Commits:** nothing. It is a view, not part of the plan. Escape or pointercancel restores the view from before the pan.
- **Re-renders:** the Planner (the transform changes). No store subscriber re-renders.
- **Own pointer events:** yes (pan). Drops from the tray still land in the right cell at any zoom, because the browser
  hit-tests the transformed page (`geometry.test.ts` checks the maths of this).

## F4 Rubber-band selection (Level 1), own pointer events

- **Code:** `src/planner/useSelectionGesture.ts`, `rectFromPoints` and `rectsIntersect` in `geometry.ts`.
- **How:** pointer down on empty space (not on a button or item), then drag: a semi-transparent accent rectangle is
  drawn, and the items it touches get the `preview` class (a dashed outline, different from the solid `selected`
  border). Hit-testing compares `getBoundingClientRect()` of the rectangle and of each `[data-item-id]` element, all in
  screen coordinates, so any zoom or pan works.
- **Transient state:** a ref (pointer id, start point, previous selection, hits) and local state (`band`, `previewIds`).
- **Commits:** on pointerup, `useSelectionStore.select(...)`. A drag under 4 px is a click on empty space and clears
  the selection. Escape (capture phase) or pointercancel cancels and keeps the previous selection.
- **Re-renders:** the Planner during the drag (rectangle and preview outlines); components that read `selectedIds` after the commit.
- **Own pointer events:** yes.

## F5 Lasso (Level 2), own pointer events

- **Code:** the same hook (`tool: "lasso"`), `pointInPolygon` and `rectCenter` in `geometry.ts` (tested), the SVG
  `polyline` in `Planner.tsx`, the toggle in the toolbar (keys `R` and `L`).
- **How:** the free-hand path is collected on every move and drawn as an SVG polyline. Items are selected when the
  **centre** of their box is inside the polygon (ray casting).
- **Transient state, commit, re-renders:** as for F4 (`lassoPath` is the extra local state).
- **Own pointer events:** yes.

## F6 Selection modifiers (Level 2), own pointer events

- **Code:** `modeFromEvent` and `combineSelection` in `geometry.ts` (tested), used by `useSelectionGesture.ts`.
- **How:** no modifier = replace, Shift = add, Alt = subtract, Ctrl/Cmd = invert. The modifiers are read from each
  pointer event, so the live preview follows them while dragging, and the ones held at pointerup are applied.
- **Commits:** `select(combineSelection(previous, hits, mode), "replace")`, once.
- **Own pointer events:** yes (it is part of the same gesture).

## F2 and F11 Move items, single or as a group, own pointer events

- **Code:** `src/planner/useItemDrag.ts`; store actions `moveItems` and `duplicateItems` in `src/store/usePlanStore.ts`.
- **How:** planned items no longer use HTML5 drag. A drag starts after 4 px. A selected item moves the **whole
  selection**, an unselected item moves only itself. A ghost shows "N items" and follows the pointer; the target cell
  is found with `document.elementFromPoint(x, y)?.closest("[data-cell]")` and highlighted. Alt/Option at the drop
  makes copies. A click (no movement) still selects, and a double-click still edits; the click that ends a drag is swallowed.
- **Transient state:** a ref (pointer id, ids, active, cancelled) and local state (`view`: ghost, target cell, index).
- **Commits:** on pointerup, one `moveItems(ids, day, slot, index, label)` or `duplicateItems(...)` = one undo step.
  The usual rule applies: the same food in the same slot merges. Escape, pointercancel, or a drop outside every cell change nothing.
- **Re-renders:** the Planner while dragging; after the drop, everything that reads `items`.
- **Own pointer events:** yes.

## F9 Reorder with an insertion preview (Level 2), own pointer events

- **Code:** `insertionIndex` in `useItemDrag.ts`, the `insert-line` in `Planner.tsx` and `CellSummary.tsx`, and the optional
  `index` parameter of `moveItems` / `duplicateItems` in the store.
- **How:** the order of items in a slot is their order in the `items` array. While dragging, the index is the number of
  the cell's other items above the pointer (the dragged ones don't count). An animated line shows where the drop will
  land (the animation is off for `prefers-reduced-motion`). A reorder that changes nothing visible adds no undo step.
- **Commits:** the same single `moveItems(..., index)` call as above.
- **Own pointer events:** yes.

## F22 Context menu and shortcut list (Level 2)

- **Code:** `src/components/ContextMenu.tsx`, `src/components/ShortcutDialog.tsx`, `src/planner/usePlannerMenu.tsx`.
- **How:** right-click an item or a selection: Edit portion, Add one more, Duplicate to… (the 7 days), Delete. Right-click a
  cell: Paste, Clear cell. Ctrl/Cmd+C and +V copy and paste into the cell under the pointer. `?` or the toolbar button opens the
  shortcut list. The menu opens at the pointer, stays inside the window, closes on Escape / outside click / scroll / resize, and
  is keyboard-driven (arrows, Home, End, Enter, Right and Left for the submenu).
- **Transient state:** the open menu is local state; the clipboard is a ref (plus a state flag for the Paste item).
- **Commits:** each menu action is one plan-store action = one undo step.
- **Own pointer events:** no (it uses `contextmenu`, clicks and keys). It is not one of the pointer-logic features.

## F17 History panel (Level 3)

- **Code:** `src/store/usePlanStore.ts` (`past`, `future`, `label`, `jumpTo`), `src/components/HistoryPanel.tsx`,
  `src/planner/labels.ts` (tested) and `describe.ts`.
- **How:** every history entry is `{ label, items }`, and every plan action takes an optional `label` ("Added Banana to Mon
  lunch", "Moved 3 items to Tue dinner", "Portion of Rice: 150 g → 200 g"). `jumpTo(index)` moves to any past or future point
  as **one** step: the points before can still be undone, the points after can still be redone.
- **Re-renders:** `HistoryPanel` subscribes to `past`, `label` and `future`; the Planner to `items` and the lengths.
- **Own pointer events:** no.

## Task 6 Store robustness

- Removing items also deselects them; undo, redo, `jumpTo` and a merging move drop selected ids that no longer exist.
- No action adds an undo step when nothing would change (`withHistory` compares the items; `setPortion`, `moveItems`,
  `removeItems` and `addItems` check first). Calling `useSelectionStore.getState()` from a store action is fine because a
  Zustand store is a plain object: hooks are only needed to **subscribe a component**.

## Meal builder and My Meals

- **Code:** `src/pages/Explorer.tsx`, `src/store/useMealsStore.ts` (`updateMeal`, `duplicateMeal`),
  `src/components/MealPlacementDialog.tsx`, `src/store/useViewStore.ts`.
- **Decision:** a meal placed in the planner is **copied**: its ingredients become ordinary planned items, so editing the saved
  meal later does not change past plans (also written as a comment where it is added).

## Goals and completion

- **Code:** `src/pages/Profile.tsx`, `src/store/useProfileStore.ts` (`customTargets`), `src/store/useTargets.ts`,
  `src/balance.ts` (`BALANCE_TOLERANCE = 0.1`, `weekInBalance`, tested), `src/components/BalanceBanner.tsx`.
- **How:** `useTargets()` returns the custom goals if set, otherwise the calculated ones. When all 7 days are within ±10% of the
  daily calorie goal, a banner with a CSS confetti burst appears on the Dashboard and the Planner (the confetti is off for
  `prefers-reduced-motion`).

## Features not covered

F14 and F16 are not described in the tasks I was given, so they are not documented here. Please check which features they are.

## Level 2/3 features with our own pointer logic

Five: **F5** lasso, **F6** selection modifiers, **F9** reorder with an insertion preview, **F2** single-item pointer move and
**F11** group move. (The tasks name the levels of F5, F6 and F9 as Level 2; they do not state the levels of F2 and F11, so
check those two against the teacher's list.) F22 (Level 2) and F17 (Level 3) are not pointer-based. F13 and F4 are Level 1.
