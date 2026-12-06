# What changed, task by task

One commit per task, in this order. Each section lists the files that were **created (new)** or **changed**, and how.
Comments were added to the code: every new file starts with what it is for, and the gesture hooks explain where their
transient state lives and where they commit.

Checks run after every task: `npx tsc --noEmit`, `npm test`, `npm run build`. Final state: **66 tests pass, the build passes.**
Not checked: the gestures in a real browser (no browser was available here), and the PlantUML file was not rendered.

## Task 6: store robustness (commit a356763)

| File | How |
|---|---|
| `src/store/usePlanStore.ts` (changed) | `removeItem` now goes through `removeItems`, which also calls `useSelectionStore.getState().deselect(ids)`. `undo` and `redo` call `keepOnly` with the new items. `withHistory` returns the old state when the items are the same objects, so no undo step. `setPortion` returns early for an unknown id or the same grams. |
| `src/store/useSelectionStore.ts` (changed) | Two new actions: `deselect(ids)` and `keepOnly(existingIds)`. They return the same state when nothing changes, so nothing re-renders. |
| `src/pages/Planner.tsx` (changed) | Removed the `clear()` calls after undo, redo and delete: the store now removes only the ids that disappeared. |
| `tests/usePlanStore.test.ts` (new) | 11 tests for the above, with a small in-memory `localStorage`. |
| `package.json` (changed) | `npm test` also runs the new test file. |

## Task 4: pan and zoom, F13 (commit 2cde447)

| File | How |
|---|---|
| `src/planner/geometry.ts` (new) | Pure maths: `clamp`, `zoomAround` (keeps the point under the pointer fixed), the 50% to 200% limits. |
| `src/planner/keys.ts` (new) | `isTypingTarget`, so single-key shortcuts ignore text fields. |
| `src/planner/usePanZoom.ts` (new) | The hook: `view` in local state, Ctrl/Cmd+wheel with a non-passive listener, Space or middle-button pan with pointer events and `setPointerCapture`, Escape and `pointercancel` restore the view. |
| `src/pages/Planner.tsx` (changed) | The grid is wrapped in `.calendar-viewport` > `.calendar-canvas` (CSS transform). Toolbar: zoom −, the %, +, Reset view. Key `0` resets. |
| `src/index.css` (changed) | Viewport, canvas, cursors, zoom label. |
| `tests/geometry.test.ts` (new) | Tests for `clamp` and `zoomAround`, including that a cell stays under the pointer at any zoom. |

## Task 5: rubber-band selection, F4 (commit 5b33b55)

| File | How |
|---|---|
| `src/planner/useSelectionGesture.ts` (new) | Rectangle drag on empty space. Ref for the gesture, local state for the rectangle and the preview. Commits `select(hits, "replace")` on pointerup. A drag under 4 px clears the selection. |
| `src/planner/geometry.ts` (changed) | `rectFromPoints`, `rectsIntersect`. |
| `src/planner/usePanZoom.ts` (changed) | Escape is now handled in the capture phase and marks the event, so the Planner's own Escape (clear selection) does not also run. |
| `src/pages/Planner.tsx` (changed) | One pointer handler chain on the viewport: pan first, then selection. Items get `data-item-id` and a `preview` class. The old "click the background clears" handler was removed (the tiny drag does it). |
| `src/index.css` (changed) | `.rubber-band` and the dashed `preview` outline. |
| `tests/geometry.test.ts` (changed) | Tests for the rectangle functions. |

## Task 7: lasso and selection modifiers, F5 and F6 (commit ad825d2)

| File | How |
|---|---|
| `src/planner/useSelectionGesture.ts` (changed) | Takes a `tool` (rectangle or lasso). The lasso collects points and selects items whose centre is inside. Modifiers are read from the pointer events, for the live preview and at the commit. |
| `src/planner/geometry.ts` (changed) | `pointInPolygon`, `rectCenter`, `modeFromEvent`, `combineSelection`. |
| `src/pages/Planner.tsx` (changed) | Toolbar "Select: Rectangle / Lasso" (keys `R` and `L`), the SVG polyline, and the new tray hint text. |
| `src/index.css` (changed) | `.lasso`, the toolbar toggle. |
| `tests/geometry.test.ts` (changed) | Tests for polygon hit-testing (including a concave shape) and the four modifier modes. |

## Task 8: move items with our own pointer drag, F2 and F11 (commit f3c0a45)

| File | How |
|---|---|
| `src/planner/useItemDrag.ts` (new) | The pointer drag: start after 4 px, a selected item takes the whole selection, ghost, target cell by `elementFromPoint`, Alt copies, one store call on pointerup, Escape and `pointercancel` cancel, the click after a drag is swallowed. |
| `src/store/usePlanStore.ts` (changed) | New `moveItems` and `duplicateItems`, sharing one `placeInSlot` helper that applies the same-food merge rule. `moveItem` now calls `moveItems`. |
| `src/pages/Planner.tsx` (changed) | Planned items lose `draggable`/`onDragStart` and use the hook's handlers. The tray keeps HTML5 drag. Cell highlight and the ghost. |
| `src/planner/usePanZoom.ts` (changed) | `isSpaceHeld`, so an item drag stays out of the way of Space+drag. |
| `src/index.css` (changed) | Ghost, drop-target outline, faded originals, `user-select: none`. |
| `tests/usePlanStore.test.ts` (changed) | 6 tests for move and duplicate (one undo step, merge, no-op cases). |

## Task 9: reorder with an insertion preview, F9 (commit 408cda4)

| File | How |
|---|---|
| `src/store/usePlanStore.ts` (changed) | `moveItems` and `duplicateItems` take an optional `index`; `mergeInto` can insert at a position. A reorder that changes nothing visible adds no undo step (`sameLayout`). |
| `src/planner/useItemDrag.ts` (changed) | `insertionIndex`: the number of the cell's other items above the pointer. Passed to the store on pointerup. |
| `src/pages/Planner.tsx` and `src/components/CellSummary.tsx` (changed) | Draw the `insert-line` before the right item (cards, and rows of a compact summary). |
| `src/index.css` (changed) | The line, animated with `grow-across`, only when motion is allowed. |
| `tests/usePlanStore.test.ts` (changed) | 7 tests for ordering. |

## Task 10: context menu, clipboard and shortcut list, F22 (commit 7fafecf)

| File | How |
|---|---|
| `src/components/ContextMenu.tsx` (new) | The menu and its submenu: positioned at the pointer and kept inside the window, closes on Escape / outside click / scroll / resize, arrow-key navigation. |
| `src/components/ShortcutDialog.tsx` (new) | The "?" list of every shortcut; Escape closes it. |
| `src/planner/usePlannerMenu.tsx` (new) | Builds the item and cell menus, and the clipboard (copy and paste). Each action is one store call. |
| `src/planner/useItemDrag.ts` (changed) | Exports `parseCellKey` and `cellAt` for the menu. |
| `src/store/usePlanStore.ts` (changed) | `duplicateItems` accepts `"same"` as the slot: each copy keeps its own slot, in one undo step. |
| `src/pages/Planner.tsx` (changed) | `onContextMenu`, Ctrl+C, Ctrl+V, `?`, Ctrl+Shift+Z, and a "?" toolbar button. |
| `src/index.css` (changed) | Menu and dialog styles. |
| `tests/usePlanStore.test.ts` (changed) | A test for duplicating with `"same"`. |

## Task 11: history panel, F17 (commit 5a52c51)

| File | How |
|---|---|
| `src/store/usePlanStore.ts` (changed) | History entries are `{ label, items }`; the store has a `label`; every action takes an optional label; new `jumpTo(index)` (one step, redo still works). |
| `src/planner/labels.ts` (new) | Pure label wording ("Added Banana to Mon lunch"). |
| `src/planner/describe.ts` (new) | Food names for labels, read before the action runs. |
| `src/components/HistoryPanel.tsx` (new) | Newest first, current point marked, points after it shown as undone; click to jump. |
| `src/pages/Planner.tsx`, `src/planner/useItemDrag.ts`, `src/planner/usePlannerMenu.tsx` (changed) | Every caller now passes a label. History toggle in the toolbar. |
| `src/index.css` (changed) | Panel styles. |
| `tests/usePlanStore.test.ts` (changed), `tests/labels.test.ts` (new) | 6 history tests and 3 label tests. |

## Task 12: meal builder and My Meals (commit 4ace268)

| File | How |
|---|---|
| `src/pages/Explorer.tsx` (changed) | The creator has a required name, editable grams per ingredient (default one serving), a remove button, and live totals with `totals()` and `<MacroBar>`. Saved meals: Rename (inline), Edit (reopens the creator), Duplicate, Delete (confirm first), Add to planner. |
| `src/store/useMealsStore.ts` (changed) | New `updateMeal` and `duplicateMeal`. |
| `src/components/MealPlacementDialog.tsx` (new) | The day and slot chooser. |
| `src/store/useViewStore.ts` (new) | The planner's viewed day lives here, so the Explorer can open the planner on a chosen day. |
| `src/pages/Planner.tsx` (changed) | Reads the viewed day from `useViewStore`. |
| `src/index.css` (changed) | Builder and dialog styles. |
| `tests/useMealsStore.test.ts` (new) | 4 tests. |

The decision is written as a comment in `Explorer.tsx`: a meal placed in the planner is **copied**, so editing the saved meal later does not change past plans.

## Task 13: goals and completion (commit ca575f5)

| File | How |
|---|---|
| `src/store/useProfileStore.ts` (changed) | New `customTargets`, `setCustomTargets`, `resetCustomTargets`. |
| `src/store/useTargets.ts` (changed) | Returns the custom goals if set, otherwise the calculated ones. |
| `src/validation.ts` (changed) | `goalLimits` and `checkTargets` for the four goal boxes. |
| `src/pages/Profile.tsx` (changed) | "Set your own goals" with Save goals and Reset to recommended. |
| `src/balance.ts` (new) | `BALANCE_TOLERANCE = 0.1`, `dayInBalance`, `weekInBalance`. |
| `src/store/useWeekInBalance.ts` (new) | Totals the 7 days and applies the rule. |
| `src/components/BalanceBanner.tsx` (new) | The banner with a CSS confetti burst. |
| `src/pages/Dashboard.tsx`, `src/pages/Planner.tsx` (changed) | Show the banner. |
| `src/index.css` (changed) | Banner and confetti (animated only when motion is allowed). |
| `tests/balance.test.ts` (new) | 5 tests, including the ±10% edges and `checkTargets`. |

## Task 14: documentation (this commit)

| File | How |
|---|---|
| `docs/architecture.puml` (new) | Stores with their state and actions, components with their selectors, and a "Transient gesture state (outside the store)" package. Each gesture has an arrow labelled "commit on pointerup" to the store action it calls. |
| `docs/person1-notes.md` (new) | One section per feature: where the code is, how it works, where the transient state lives, where it commits, what re-renders, and whether it uses our own pointer events. |
| `docs/changes-by-task.md` (new) | This document. |
