import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import {
  FOOD_CATEGORIES,
  type Day,
  type FoodCategory,
  type Page,
  type PlannedItem,
  type Slot,
} from "../types";
import { foods, searchFoods } from "../data/foods";
import { FoodCard } from "../components/FoodCard";
import { MealIcon } from "../components/MealIcon";
import { MacroBar } from "../components/MacroBar";
import { Progress } from "../components/Progress";
import { PlannerCell } from "../components/PlannerCell";
import { PlannerTiles } from "../components/PlannerTiles";
import { displayName, dominantTone } from "../foodDisplay";
import { scrollItemIntoCell } from "../planner/scrollIntoCell";
import { PortionEditor } from "./PortionEditor";
import { usePlanStore } from "../store/usePlanStore";
import { useMealsStore } from "../store/useMealsStore";
import { useViewStore } from "../store/useViewStore";
import { useSelectionStore } from "../store/useSelectionStore";
import {
  days,
  findFood,
  foodLabel,
  format,
  percent,
  selectDayNutrition,
  selectItemNutrition,
  selectMealNutrition,
  selectNutritionGoalStatus,
  slots,
  today,
  totals,
} from "../nutrition";
import { useTargets } from "../store/useTargets";
import { usePanZoom } from "../planner/usePanZoom";
import { useSelectionGesture, type SelectTool } from "../planner/useSelectionGesture";
import { useItemDrag } from "../planner/useItemDrag";
import { usePaletteDrag } from "../planner/usePaletteDrag";
import { usePlannerAutoScroll } from "../planner/usePlannerAutoScroll";
import {
  MAX_PORTION_GRAMS,
  MIN_PORTION_GRAMS,
  PORTION_STEP_GRAMS,
  usePortionResize,
} from "../planner/usePortionResize";
import { usePlannerMenu } from "../planner/usePlannerMenu";
import { ShortcutDialog } from "../components/ShortcutDialog";
import { isTypingTarget } from "../planner/keys";
import { nameOfFood, namesOf } from "../planner/describe";
import { addedOneMoreLabel, portionLabel, removedLabel } from "../planner/labels";
import { HistoryPanel } from "../components/HistoryPanel";
import { BalanceBanner } from "../components/BalanceBanner";

// The dataset has thousands of foods, so only the first matches are drawn.
const TRAY_LIMIT = 30;

export function Planner({ go }: { go: (p: Page) => void }) {
  const [tab, setTab] = useState<"All foods" | FoodCategory | "Saved meals">("All foods");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false); // the "?" list
  const [historyOpen, setHistoryOpen] = useState(false); // the History panel
  const [search, setSearch] = useState(""); // filters whichever tray tab is open
  const searchBox = useRef<HTMLInputElement>(null);
  const viewedDay = useViewStore((s) => s.viewedDay); // the day shown in the side panel
  const { setViewedDay } = useViewStore.getState(); // (in a store, so other pages can set it)

  // Each line picks one thing from a store; the page re-renders when that thing changes.
  const items = usePlanStore((s) => s.items);
  const canUndo = usePlanStore((s) => s.past.length > 0);
  const canRedo = usePlanStore((s) => s.future.length > 0);
  const { addItem, removeItem, removeItems, setPortion, undo, redo } = usePlanStore.getState(); // actions never change, so there is nothing to subscribe to
  const meals = useMealsStore((s) => s.meals);
  const panZoom = usePanZoom(); // pan and zoom of the grid (transient view state, see the hook)
  const autoScroll = usePlannerAutoScroll(panZoom.autoPanVertical);
  const [tool, setTool] = useState<SelectTool>("rectangle"); // how a drag on empty space selects
  const rubberBand = useSelectionGesture(panZoom.viewportRef, tool); // rectangle or lasso
  const itemDrag = useItemDrag({
    isPanKey: panZoom.isSpaceHeld,
    autoScroll,
    onDropped: (day) => setViewedDay(day), // show the day that just received the items
  }); // moves planned items with pointer events
  const paletteDrag = usePaletteDrag(autoScroll); // drags foods/meals from the palette with pointer events
  const portionResize = usePortionResize((id, from, to, name) =>
    setPortion(id, to, portionLabel(name, from, to)),
  );
  const displayedItems = useMemo(() => {
    const preview = portionResize.preview;
    if (!preview) return items;
    const item = items.find((planned) => planned.id === preview.itemId);
    if (!item || item.grams === preview.grams) return items;
    return items.map((planned) =>
      planned.id === item.id ? { ...planned, grams: preview.grams } : planned,
    );
  }, [items, portionResize.preview]);
  const selectedIds = useSelectionStore((s) => s.selectedIds);
  const hover = useSelectionStore((s) => s.hover);
  const { select, toggle, clear, setHover } = useSelectionStore.getState();
  const selectedFoodIds = useMemo(() => {
    const selected = new Set(selectedIds);
    return new Set(items.filter((item) => selected.has(item.id)).map((item) => item.foodId));
  }, [items, selectedIds]);
  const hoveredFoodIds = useMemo(() => {
    const foodIds = new Set(hover?.foodIds ?? []);
    if (hover?.foodId) foodIds.add(hover.foodId);
    if (hover?.itemId) {
      const item = items.find((planned) => planned.id === hover.itemId);
      if (item) foodIds.add(item.foodId);
    }
    if (
      hover?.day &&
      !hover.itemId &&
      !hover.foodId &&
      !hover.foodIds?.length &&
      !hover.mealId
    ) {
      for (const item of items) {
        if (item.day === hover.day) foodIds.add(item.foodId);
      }
    }
    return foodIds;
  }, [hover, items]);

  // Right-click menu and Ctrl+C / Ctrl+V.
  const menu = usePlannerMenu({ viewedDay, setEditingId, setViewedDay });

  // Keyboard shortcuts for the planner.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't undo/redo when typing in a text field, or when the user is editing a contentEditable element.
      if (isTypingTarget(e.target)) return;

      const mod = e.ctrlKey || e.metaKey; // Ctrl on Windows, Cmd on Mac
      const key = e.key.toLowerCase(); // Caps Lock turns "z" into "Z"

      if (mod && key === "z") {
        e.preventDefault(); // stop the browser's own undo
        if (e.shiftKey) redo(); // Ctrl+Shift+Z is redo too
        else undo(); // the store drops selected ids that the undo removed
      } else if (mod && key === "c") {
        if (menu.copySelection()) e.preventDefault(); // nothing selected: leave normal copying alone
      } else if (mod && key === "v") {
        if (menu.paste()) e.preventDefault();
      } else if (e.key === "?") {
        setShortcutsOpen(true); // "?" lists every shortcut
      } else if (mod && key === "y") {
        e.preventDefault(); // stop the browser's own redo / history shortcut
        redo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        // Read the selection at the moment of the key press.
        const ids = useSelectionStore.getState().selectedIds;
        if (ids.length === 0) return;
        e.preventDefault(); // Backspace can mean "go back" in some browsers
        removeItems(ids, removedLabel(namesOf(ids))); // the store also deselects them
      } else if (!mod && !e.altKey && key === "r") {
        setTool("rectangle"); // R: rectangle selection
      } else if (!mod && !e.altKey && key === "l") {
        setTool("lasso"); // L: lasso selection
      } else if (e.key === "0" && !mod && !e.altKey) {
        panZoom.reset(); // "0" resets the zoom and the pan
      } else if (e.key === "Escape") {
        // A gesture that was just cancelled by Escape has marked the event, and keeps the selection.
        if (!e.defaultPrevented) clear();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      // Stop listening when the Planner is closed.
      window.removeEventListener("keydown", onKey);
      clear();
      setHover(null);
    };
  }, [undo, redo, removeItems, clear, setHover, panZoom.reset, menu.copySelection, menu.paste]);

  // Coming from "+ Add" on the Dashboard: briefly highlight that slot's cell on the viewed day.
  useEffect(() => {
    const { focusSlot, setFocusSlot } = useViewStore.getState();
    if (!focusSlot) return;
    setFocusSlot(null);
    const cell = document.querySelector<HTMLElement>(
      `[data-cell="${CSS.escape(`${viewedDay}-${focusSlot}`)}"]`,
    );
    if (!cell) return;
    cell.classList.add("cell-flash");
    const timer = window.setTimeout(() => cell.classList.remove("cell-flash"), 2000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once, when the planner opens
  }, []);

  // Items that were just selected, dropped, pasted or duplicated are scrolled into view inside
  // their cell. An item counts as "arrived" when it is new, or when it sits in another cell.
  const seen = useRef<{ selected: Set<string>; cells: Map<string, string> } | null>(null);
  useEffect(() => {
    const cells = new Map(items.map((item) => [item.id, `${item.day}-${item.slot}`]));
    const previous = seen.current;
    seen.current = { selected: new Set(selectedIds), cells };
    if (!previous) return; // first render: nothing has arrived yet
    const arrived = [
      ...selectedIds.filter((id) => !previous.selected.has(id)),
      ...items
        .filter((item) => previous.cells.get(item.id) !== cells.get(item.id))
        .map((item) => item.id),
    ];
    arrived.forEach(scrollItemIntoCell);
  }, [items, selectedIds]);

  const dayTotals = selectDayNutrition(displayedItems, viewedDay);
  const viewedName = days.find((d) => d.id === viewedDay)?.name.toUpperCase();
  const targets = useTargets();
  const dayGoalStatus = targets ? selectNutritionGoalStatus(dayTotals, targets) : null;
  const left = targets ? targets.kcal - dayTotals.kcal : 0;
  const dayIsEmpty = !items.some((item) => item.day === viewedDay && findFood(item.foodId));
  const editing = items.find((item) => item.id === editingId);
  const savePortion = (grams: number) => {
    if (!editing) return;
    const currentItem = usePlanStore
      .getState()
      .items.find((item) => item.id === editing.id);
    if (!currentItem || currentItem.grams === grams) return;
    setPortion(
      currentItem.id,
      grams,
      portionLabel(nameOfFood(currentItem.foodId), currentItem.grams, grams),
    );
  };
  const matches = ({ name }: { name: string }) =>
    name.toLowerCase().includes(search.trim().toLowerCase());
  const category: FoodCategory | "all" = tab === "All foods" || tab === "Saved meals" ? "all" : tab;
  const trayFoods =
    tab === "Saved meals" ? [] : searchFoods({ query: search, category }).slice(0, TRAY_LIMIT);
  const trayMeals = tab === "Saved meals" ? meals.filter(matches) : [];

  // What every planned item shares, however it is drawn: selecting, dragging and editing.
  const itemProps = (item: PlannedItem, extraClass: string) => {
    const isSelected = selectedIds.includes(item.id);
    const isHovered = hover?.itemId
      ? hover.itemId === item.id
      : hover?.foodId === item.foodId || hover?.foodIds?.includes(item.foodId);
    return {
      className: `${extraClass} ${isSelected ? "selected" : ""} ${isHovered ? "linked-hover" : ""} ${rubberBand.previewIds.includes(item.id) ? "preview" : ""} ${itemDrag.draggedIds.includes(item.id) ? "dragging" : ""}`,
      "data-item-id": item.id, // lets the rubber band find this item on screen
      "aria-pressed": isSelected,
      ...itemDrag.handlersFor(item), // our own pointer drag: pointerdown/move/up/cancel
      onPointerEnter: () => setHover({ itemId: item.id, foodId: item.foodId, day: item.day }),
      onPointerLeave: () => {
        if (
          useSelectionStore.getState().hover?.itemId === item.id
        ) {
          setHover(null);
        }
      },
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation(); // don't let the click notify other components
        if (itemDrag.consumeClick()) return; // this click only ended a drag
        if (e.ctrlKey || e.metaKey || e.shiftKey) {
          toggle(item.id); // Ctrl, Cmd or Shift: add or remove from the selection
        } else {
          select([item.id], "replace"); // select only this one
        }
      },
      onDoubleClick: () => setEditingId(item.id), // open the portion editor
    };
  };

  const portionHandle = (item: PlannedItem, name: string) => {
    const grams =
      portionResize.preview?.itemId === item.id ? portionResize.preview.grams : item.grams;
    return (
      <div
        className={`portion-resize-handle ${portionResize.preview?.itemId === item.id ? "active" : ""}`}
        role="slider"
        tabIndex={0}
        aria-label={`Portion size for ${name}`}
        aria-valuemin={MIN_PORTION_GRAMS}
        aria-valuemax={MAX_PORTION_GRAMS}
        aria-valuenow={grams}
        aria-valuetext={`${grams} grams`}
        aria-orientation="vertical"
        title="Drag up for more, down for less; arrow keys change it by 10 g"
        onPointerDown={(event) => portionResize.begin(event, item, name)}
        onPointerMove={portionResize.move}
        onPointerUp={portionResize.end}
        onPointerCancel={portionResize.cancel}
        onKeyDown={(event) => {
          let next: number | null = null;
          if (event.key === "ArrowUp" || event.key === "ArrowRight") {
            next = grams + PORTION_STEP_GRAMS;
          } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
            next = grams - PORTION_STEP_GRAMS;
          } else if (event.key === "Home") {
            next = MIN_PORTION_GRAMS;
          } else if (event.key === "End") {
            next = MAX_PORTION_GRAMS;
          }
          if (next !== null) {
            event.preventDefault();
            portionResize.adjust(item, name, next);
          }
        }}
      />
    );
  };

  const cell = (day: Day, slot: Slot) => {
    // Items whose food is unknown are left out, so their cell still shows the "+".
    const here = displayedItems.filter(
      (item) => item.day === day && item.slot === slot && findFood(item.foodId),
    );
    const cellKey = `${day}-${slot}`;
    const itemTarget = itemDrag.view?.cellKey === cellKey; // planned items are over this cell
    const trayTarget = paletteDrag.view?.cellKey === cellKey; // a tray food or meal is over it
    // While something is dragged over this cell: the id of the item the insertion line goes before,
    // or "end". The dragged items themselves don't count, because they are leaving their place.
    let insertBefore: string | null = null;
    if (itemTarget && itemDrag.view && itemDrag.view.index !== null) {
      const others = here.filter((item) => !itemDrag.draggedIds.includes(item.id));
      insertBefore = itemDrag.view.index < others.length ? others[itemDrag.view.index].id : "end";
    } else if (trayTarget) {
      insertBefore = "end"; // tray foods are added at the end of the cell
    }
    const isEmpty = here.length === 0;
    return (
      <PlannerCell
        key={day}
        cellKey={cellKey}
        className={`${isEmpty ? "is-empty" : ""} ${itemTarget || trayTarget ? "drop-target" : ""}`}
        hoveredDay={
          hover?.day === day &&
          !hover.itemId &&
          !hover.foodId &&
          !hover.foodIds?.length &&
          !hover.mealId
        }
      >
        {isEmpty &&
          (itemTarget && itemDrag.view ? (
            <span className="drop-hint">
              {itemDrag.view.count === 1 ? "Drop 1 item here" : `Drop ${itemDrag.view.count} items here`}
              <small>Alt to copy</small>
            </span>
          ) : trayTarget ? (
            <span className="drop-hint">Drop here</span>
          ) : (
            <span className="empty">+</span>
          ))}
        {here.map((item) => {
          const food = findFood(item.foodId);
          if (!food) return null;
          const isResizing = portionResize.preview?.itemId === item.id;
          return (
            <Fragment key={item.id}>
              {insertBefore === item.id && <div className="insert-line" />}
              <div className={`planned-item-wrap ${isResizing ? "is-resizing" : ""}`}>
                <button
                  {...itemProps(item, `planned tint-${dominantTone(food)}`)}
                  title={foodLabel(food, item.grams)}
                >
                  <b>{displayName(food.name).title}</b>
                  <small>{`${item.grams} g · ${format(selectItemNutrition(item).kcal)} kcal`}</small>
                  <MacroBar food={food} />
                </button>
                {(selectedIds.includes(item.id) || isResizing) && portionHandle(item, food.name)}
              </div>
            </Fragment>
          );
        })}
        {insertBefore === "end" && !isEmpty && <div className="insert-line" />}
      </PlannerCell>
    );
  };

  return (
    <>
      <section className="planner-toolbar">
        <h2>Your week</h2>
        {/* One container: history, selection tool, view, help. The view buttons only change how
          the grid is drawn, never the plan. */}
        <div className="toolbar-box" role="toolbar" aria-label="Planner tools">
          <button disabled={!canUndo} onClick={undo} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)">
            ↶ Undo
          </button>
          <button disabled={!canRedo} onClick={redo} aria-label="Redo (Ctrl+Y)" title="Redo (Ctrl+Y)">
            ↷ Redo
          </button>
          <button
            aria-pressed={historyOpen}
            onClick={() => setHistoryOpen((open) => !open)}
            aria-label={historyOpen ? "Hide history" : "Show history"}
            title={historyOpen ? "Hide history" : "Show history"}
          >
            History
          </button>
          <i className="toolbar-sep" aria-hidden="true" />
          <span className="toolbar-label">Select</span>
          <div className="segmented" role="group" aria-label="Selection tool">
            <button
              aria-pressed={tool === "rectangle"}
              onClick={() => setTool("rectangle")}
              aria-label="Rectangle selection (R)"
              title="Rectangle selection (R)"
            >
              Rectangle
            </button>
            <button
              aria-pressed={tool === "lasso"}
              onClick={() => setTool("lasso")}
              aria-label="Lasso selection (L)"
              title="Lasso selection (L)"
            >
              Lasso
            </button>
          </div>
          <i className="toolbar-sep" aria-hidden="true" />
          <button
            onClick={panZoom.zoomOut}
            disabled={!panZoom.canZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
          >
            −
          </button>
          <span className="zoom-label" aria-live="polite">
            {Math.round(panZoom.view.zoom * 100)}%
          </span>
          <button
            onClick={panZoom.zoomIn}
            disabled={!panZoom.canZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
          >
            +
          </button>
          <button onClick={panZoom.reset} aria-label="Reset view (0)" title="Reset view (0)">
            Reset view
          </button>
          <i className="toolbar-sep" aria-hidden="true" />
          <button
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts (?)"
            title="Keyboard shortcuts (?)"
          >
            ?
          </button>
        </div>
      </section>
      <BalanceBanner />
      <section className="planner-layout">
        <div className="calendar card">
          {/* Clicking empty space clears the selection: the rubber band treats a tiny drag as a click. */}
          {/* The viewport clips; the canvas inside it is moved and scaled by the pan and zoom. */}
          <div
            className={`calendar-viewport ${panZoom.panning ? "panning" : panZoom.spaceHeld ? "pan-ready" : ""}`}
            ref={panZoom.viewportRef}
            onPointerEnter={() => panZoom.setHovering(true)}
            onPointerLeave={() => panZoom.setHovering(false)}
            // Each gesture answers "true" when the event was its own. Pan has priority (Space or the
            // middle button); otherwise empty space starts the rubber band.
            onPointerDown={(e) => panZoom.beginPan(e) || rubberBand.begin(e)}
            onPointerMove={(e) => panZoom.movePan(e) || rubberBand.move(e)}
            onPointerUp={(e) => panZoom.endPan(e) || rubberBand.end(e)}
            onPointerCancel={(e) => panZoom.cancelPan(e) || rubberBand.cancel(e)}
            onContextMenu={menu.onContextMenu}
            onClickCapture={(e) => panZoom.swallowClick() && e.stopPropagation()}
          >
            <div
              className="calendar-canvas"
              style={{
                transform: `translate(${panZoom.view.x}px, ${panZoom.view.y}px) scale(${panZoom.view.zoom})`,
              }}
            >
              <div className="calendar-grid header-row">
                <span />
                {days.map((day) => {
                  const dayItems = displayedItems.filter(
                    (item) => item.day === day.id && findFood(item.foodId),
                  );
                  const dayKcal = totals(dayItems).kcal;
                  return (
                  <button
                    className={`${day.id === today ? "active-day" : ""} ${day.id === viewedDay ? "viewed-day" : ""} ${hover?.day === day.id ? "linked-hover" : ""}`}
                    aria-pressed={day.id === viewedDay}
                    onClick={() => {
                      setViewedDay(day.id);
                      select(
                        items.filter((item) => item.day === day.id).map((item) => item.id),
                        "replace",
                      );
                    }}
                    onPointerEnter={() => setHover({ day: day.id })}
                    onPointerLeave={() => {
                      if (
                        useSelectionStore.getState().hover?.day === day.id
                      ) {
                        setHover(null);
                      }
                    }}
                    key={day.id}
                  >
                    <strong className="day-name">{day.name}</strong>
                    {dayItems.length > 0 && (
                      <small className="day-kcal">{`${format(dayKcal)} kcal`}</small>
                    )}
                    {targets && <Progress value={percent(dayKcal, targets.kcal)} />}
                  </button>
                  );
                })}
              </div>
              {slots.map((slot) => (
                <div
                  className={`calendar-grid ${slot.id === "snack" ? "snack-row" : "meal-row"}`}
                  key={slot.id}
                >
                  <label>{slot.label}</label>
                  {days.map((day) => cell(day.id, slot.id))}
                </div>
              ))}
            </div>
            {rubberBand.lassoPath.length > 1 && (
              <svg className="lasso" aria-hidden="true">
                <polyline points={rubberBand.lassoPath.map((p) => `${p.x},${p.y}`).join(" ")} />
              </svg>
            )}
            {rubberBand.band && (
              <div
                className="rubber-band"
                style={{
                  left: rubberBand.band.left,
                  top: rubberBand.band.top,
                  width: rubberBand.band.right - rubberBand.band.left,
                  height: rubberBand.band.bottom - rubberBand.band.top,
                }}
              />
            )}
          </div>
        </div>
        <aside className="card day-summary">
          <p className="eyebrow pale">
            {viewedDay === today ? `TODAY · ${viewedName}` : viewedName}
          </p>
          <h2>A nourishing day</h2>
          {dayIsEmpty ? (
            <div className="empty-prompt">
              <p>Nothing on the menu yet.</p>
              <button
                className="pill orange-bg"
                onClick={() => {
                  setTab("All foods");
                  searchBox.current?.focus();
                }}
              >
                Add a meal →
              </button>
            </div>
          ) : (
            <>
              <div
                className="calorie-ring"
                data-goal-status={dayGoalStatus?.kcal}
                style={
                  { "--filled": `${percent(dayTotals.kcal, targets?.kcal)}%` } as CSSProperties
                }
              >
                <b>{format(dayTotals.kcal)}</b>
                <span>{targets ? `of ${format(targets.kcal)} kcal` : "kcal planned"}</span>
              </div>
              <div className="day-macros">
                {(
                  [
                    ["Protein", "protein"],
                    ["Carbs", "carbs"],
                    ["Fat", "fat"],
                  ] as const
                ).map(([label, key]) => (
                  <div className="day-macro" key={key}>
                    <div className="day-macro-head">
                      <span className={`dot dot-${key}`}>{label}</span>
                      <span className="day-macro-value">
                        <b>{format(dayTotals[key])}</b>
                        {targets ? ` / ${targets[key]}` : ""} g
                      </span>
                    </div>
                    <Progress value={percent(dayTotals[key], targets?.[key])} color={key} />
                  </div>
                ))}
              </div>
              <div className="remaining">
                {!targets
                  ? "Complete your setup to see your daily target."
                  : left >= 0
                    ? `${format(left)} kcal left to nourish your day.`
                    : `${format(-left)} kcal over your daily target.`}
              </div>
            </>
          )}
        </aside>
      </section>
      {historyOpen && <HistoryPanel close={() => setHistoryOpen(false)} />}
      <section className="food-tray card">
        <div className="tray-title">
          <h2>A little of what you love</h2>
        </div>
        <div className="tray-actions">
          <input
            ref={searchBox}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "Saved meals" ? "⌕ Search saved meals" : "⌕ Search foods"}
            aria-label={tab === "Saved meals" ? "Search saved meals" : "Search foods"}
          />
          {(["All foods", ...FOOD_CATEGORIES, "Saved meals"] as const).map((categoryTab) => (
            <button
              key={categoryTab}
              className={tab === categoryTab ? "active" : ""}
              onClick={() => setTab(categoryTab)}
            >
              {categoryTab}
            </button>
          ))}
        </div>
        <div className="tray-list">
          {tab !== "Saved meals" &&
            trayFoods.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                selected={selectedFoodIds.has(food.id)}
                linkedHover={hoveredFoodIds.has(food.id)}
                onClick={() => {
                  const matchingIds = items
                    .filter((item) => item.foodId === food.id)
                    .map((item) => item.id);
                  select(matchingIds, "replace");
                }}
                onPointerEnter={() => setHover({ foodId: food.id })}
                onPointerLeave={() => {
                  if (
                    useSelectionStore.getState().hover?.foodId === food.id
                  ) {
                    setHover(null);
                  }
                }}
                onPointerDown={(event) =>
                  paletteDrag.begin(event, {
                    kind: "food",
                    id: food.id,
                    name: food.name,
                    detail: `${format(food.kcal)} kcal / 100 g`,
                  })
                }
                data-palette-food-id={food.id}
                onContextMenu={menu.onContextMenu}
                onPointerMove={paletteDrag.move}
                onPointerUp={paletteDrag.end}
                onPointerCancel={paletteDrag.cancelPointer}
              />
            ))}
          {tab === "Saved meals" &&
            trayMeals.map((meal) => {
              const mealNutrition = selectMealNutrition(meal);
              const mealFoodIds = meal.ingredients.map((ingredient) => ingredient.foodId);
              const selected = mealFoodIds.some((foodId) => selectedFoodIds.has(foodId));
              const linkedHover =
                hover?.mealId === meal.id ||
                mealFoodIds.some((foodId) => hoveredFoodIds.has(foodId));
              return (
                <button
                  className={`tray-meal ${selected ? "linked-selected" : ""} ${linkedHover ? "linked-hover" : ""}`}
                  key={meal.id}
                  data-palette-meal-id={meal.id}
                  onContextMenu={menu.onContextMenu}
                  onPointerEnter={() =>
                    setHover({
                      mealId: meal.id,
                      foodIds: meal.ingredients.map((ingredient) => ingredient.foodId),
                    })
                  }
                  onPointerLeave={() => {
                    if (
                      useSelectionStore.getState().hover?.mealId === meal.id
                    ) {
                      setHover(null);
                    }
                  }}
                  onClick={() => {
                    const mealFoods = new Set(
                      meal.ingredients.map((ingredient) => ingredient.foodId),
                    );
                    const matchingIds = items
                      .filter((item) => mealFoods.has(item.foodId))
                      .map((item) => item.id);
                    select(matchingIds, "replace");
                  }}
                  onPointerDown={(event) =>
                    paletteDrag.begin(event, {
                      kind: "meal",
                      id: meal.id,
                      name: meal.name,
                      detail: `${format(mealNutrition.kcal)} kcal`,
                    })
                  }
                  onPointerMove={paletteDrag.move}
                  onPointerUp={paletteDrag.end}
                  onPointerCancel={paletteDrag.cancelPointer}
                >
                  <MealIcon />
                  <b>{meal.name}</b>
                  <small className="tone-calories">{`${format(mealNutrition.kcal)} kcal`}</small>
                </button>
              );
            })}
        </div>
        {tab !== "Saved meals" && foods.length === 0 && (
          <p className="remaining">No foods loaded yet.</p>
        )}
        {(tab !== "Saved meals" ? foods : meals).length > 0 &&
          (tab !== "Saved meals" ? trayFoods : trayMeals).length === 0 && (
            <p className="remaining">Nothing matches your search.</p>
          )}
        {tab === "Saved meals" && meals.length === 0 && (
          <p className="remaining">No saved meals yet. Create one in the Food Explorer.</p>
        )}
      </section>
      <PlannerTiles items={displayedItems} />
      {menu.element}
      {shortcutsOpen && <ShortcutDialog close={() => setShortcutsOpen(false)} />}
      {itemDrag.view && (
        // The ghost follows the pointer. pointer-events: none lets elementFromPoint see the cell below.
        <div
          className="drag-ghost"
          style={{ left: itemDrag.view.x + 14, top: itemDrag.view.y + 14 }}
        >
          {itemDrag.view.count === 1 ? "1 item" : `${itemDrag.view.count} items`}
          {itemDrag.view.copy && " · copy"}
        </div>
      )}
      {paletteDrag.view && (
        <div
          className={`palette-drag-ghost ${paletteDrag.view.valid ? "valid" : "invalid"}`}
          style={{ left: paletteDrag.view.x + 14, top: paletteDrag.view.y + 14 }}
        >
          <b>{paletteDrag.view.name}</b>
          <small>
            {paletteDrag.view.valid ? paletteDrag.view.detail : "Invalid zone — drop in a slot"}
          </small>
        </div>
      )}
      {portionResize.preview && <PortionTooltip preview={portionResize.preview} items={items} />}
      {editing && (
        <PortionEditor
          key={editing.id}
          item={editing}
          items={items}
          close={() => setEditingId(null)}
          commit={savePortion}
          apply={(grams) => {
            savePortion(grams);
            setEditingId(null);
          }}
          addOneMore={(servingGrams) => {
            addItem(
              editing.day,
              editing.slot,
              editing.foodId,
              servingGrams,
              addedOneMoreLabel(nameOfFood(editing.foodId), editing.day, editing.slot),
            );
            setEditingId(null);
          }}
          remove={() => {
            removeItem(editing.id, removedLabel([nameOfFood(editing.foodId)]));
            setEditingId(null);
          }}
        />
      )}
    </>
  );
}

// "+50 g" in a small dark bubble just below the card being resized. It is fixed to the screen
// (not inside the cell), so the cell's scrolling can never clip it.
function PortionTooltip({
  preview,
  items,
}: {
  preview: { itemId: string; grams: number };
  items: PlannedItem[];
}) {
  const card = document.querySelector<HTMLElement>(
    `[data-item-id="${CSS.escape(preview.itemId)}"]`,
  );
  const original = items.find((item) => item.id === preview.itemId);
  if (!card || !original) return null;
  const box = card.getBoundingClientRect();
  const change = preview.grams - original.grams;
  return (
    <div
      className="portion-tooltip"
      role="status"
      style={{ left: box.left + box.width / 2, top: box.bottom + 6 }}
    >
      {change === 0 ? "No change" : `${change > 0 ? "+" : "−"}${Math.abs(change)} g`}
    </div>
  );
}
