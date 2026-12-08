import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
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
import { Header } from "../components/layout/Header";
import { Macro } from "../components/Macro";
import { FoodCard } from "../components/FoodCard";
import { FoodImage } from "../components/FoodImage";
import { MealIcon } from "../components/MealIcon";
import { MacroBar } from "../components/MacroBar";
import { CellSummary } from "../components/CellSummary";
import { dominantTone } from "../foodDisplay";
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
  selectSlotNutrition,
  slots,
  today,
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
import { ContextMenu } from "../components/ContextMenu";
import { BalanceBanner } from "../components/BalanceBanner";
import { PlannerTiles } from "../components/PlannerTiles";

// The dataset has thousands of foods, so only the first matches are drawn.
const TRAY_LIMIT = 30;

// From this many items, a planner cell shows a compact summary instead of one card per item.
const COMPACT_FROM = 3;

const isDetailTileTarget = (target: EventTarget | null) =>
  target instanceof Element && target.closest(".detail-tile") !== null;

export function Planner({ go }: { go: (p: Page) => void }) {
  const [tab, setTab] = useState<"All foods" | FoodCategory | "Saved meals">("All foods");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedCells, setExpandedCells] = useState<string[]>([]); // cells showing every row
  const [shortcutsOpen, setShortcutsOpen] = useState(false); // the "?" list
  const [historyOpen, setHistoryOpen] = useState(false); // the History panel
  const [moreAt, setMoreAt] = useState<{ x: number; y: number } | null>(null); // the "⋯" menu
  const closeMore = useCallback(() => setMoreAt(null), []);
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
      onPointerLeave: (event: ReactPointerEvent<HTMLElement>) => {
        if (
          useSelectionStore.getState().hover?.itemId === item.id &&
          !isDetailTileTarget(event.relatedTarget)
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
        title="Drag up to increase or down to decrease; use arrow keys for 10 g steps"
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
      >
        <span aria-hidden="true">↕</span>
      </div>
    );
  };

  const toggleExpanded = (cellKey: string) =>
    setExpandedCells((keys) =>
      keys.includes(cellKey) ? keys.filter((key) => key !== cellKey) : [...keys, cellKey],
    );

  const cell = (day: Day, slot: Slot) => {
    // Items whose food is unknown are left out, so their cell still shows the "+".
    const here = displayedItems.filter(
      (item) => item.day === day && item.slot === slot && findFood(item.foodId),
    );
    const cellKey = `${day}-${slot}`;
    // While items are dragged over this cell: the id of the item the insertion line goes before,
    // or "end". The dragged items themselves don't count, because they are leaving their place.
    let insertBefore: string | null = null;
    if (itemDrag.view?.cellKey === cellKey && itemDrag.view.index !== null) {
      const others = here.filter((item) => !itemDrag.draggedIds.includes(item.id));
      insertBefore = itemDrag.view.index < others.length ? others[itemDrag.view.index].id : "end";
    }
    return (
      <div
        className={`cell ${
          itemDrag.view?.cellKey === cellKey || paletteDrag.view?.cellKey === cellKey
            ? "drop-target"
            : ""
        }`}
        key={day}
        data-cell={cellKey}
        data-hovered-day={
          hover?.day === day &&
          !hover.itemId &&
          !hover.foodId &&
          !hover.foodIds?.length &&
          !hover.mealId
            ? true
            : undefined
        }
      >
        {here.length === 0 && <span className="empty">+</span>}
        {here.length >= COMPACT_FROM ? (
          <CellSummary
            items={here}
            nutrition={selectSlotNutrition(displayedItems, day, slot)}
            expanded={expandedCells.includes(cellKey)}
            onToggleExpanded={() => toggleExpanded(cellKey)}
            itemProps={itemProps}
            renderPortionHandle={portionHandle}
            insertBefore={insertBefore}
          />
        ) : (
          <>
            {here.map((item) => {
              const food = findFood(item.foodId);
              if (!food) return null;
              return (
                <Fragment key={item.id}>
                  {insertBefore === item.id && <div className="insert-line" />}
                  <div
                    className={`planned-item-wrap ${portionResize.preview?.itemId === item.id ? "is-resizing" : ""}`}
                  >
                    <button {...itemProps(item, `planned tint-${dominantTone(food)}`)}>
                      {here.length === 1 && slot !== "snack" && <FoodImage food={food} size={40} />}
                      <b>{foodLabel(food, item.grams)}</b>
                      {/* Two lines, because a day column is too narrow for both values side by side. */}
                      <small>{item.grams} g</small>
                      <small className="tone-calories">{`${format(selectItemNutrition(item).kcal)} kcal`}</small>
                      <MacroBar food={food} />
                    </button>
                    {portionHandle(item, food.name)}
                  </div>
                </Fragment>
              );
            })}
            {insertBefore === "end" && <div className="insert-line" />}
          </>
        )}
      </div>
    );
  };

  return (
    <>
      <Header
        eyebrow="YOUR WEEKLY PLANNER"
        title="A little planning. A lot of good."
        subtitle="Your week, thoughtfully put together."
      />
      <section className="planner-toolbar">
        <h2>Your week</h2>
        <div className="toolbar-right">
          {/* Undo and redo, as small icon buttons, just before the view bar. */}
          <div className="toolbar-pill light">
            <button disabled={!canUndo} onClick={undo} aria-label="Undo" title="Undo (Ctrl+Z)">
              ↶
            </button>
            <button disabled={!canRedo} onClick={redo} aria-label="Redo" title="Redo (Ctrl+Y)">
              ↷
            </button>
          </div>
          {/* The view bar: selection tool, reset view, zoom. These only change how the grid is
            drawn, never the plan. "More" holds the less used commands. */}
          <div className="toolbar-pill dark" role="toolbar" aria-label="View">
            <button
              className="tool-button"
              onClick={() => setTool(tool === "rectangle" ? "lasso" : "rectangle")}
              aria-label={`Selection tool: ${tool}. Press to switch.`}
              title={`${tool === "rectangle" ? "Rectangle" : "Lasso"} selection (R / L)`}
            >
              {tool === "rectangle" ? "▭" : "◯"}
            </button>
            <button onClick={panZoom.reset} aria-label="Reset view" title="Reset view (0)">
              ⟲
            </button>
            <button onClick={panZoom.zoomOut} disabled={!panZoom.canZoomOut} aria-label="Zoom out">
              −
            </button>
            <span className="zoom-label" aria-live="polite">
              {Math.round(panZoom.view.zoom * 100)}%
            </span>
            <button onClick={panZoom.zoomIn} disabled={!panZoom.canZoomIn} aria-label="Zoom in">
              +
            </button>
            <button
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                setMoreAt({ x: box.right, y: box.bottom + 6 });
              }}
              aria-label="More"
              aria-haspopup="menu"
              title="More"
            >
              ⋯
            </button>
          </div>
        </div>
      </section>
      {moreAt && (
        <ContextMenu
          x={moreAt.x}
          y={moreAt.y}
          close={closeMore}
          items={[
            {
              label: historyOpen ? "Hide history" : "Show history",
              onSelect: () => setHistoryOpen((open) => !open),
            },
            { label: "Keyboard shortcuts (?)", onSelect: () => setShortcutsOpen(true) },
            {
              label: `${tool === "rectangle" ? "✓ " : ""}Rectangle selection (R)`,
              onSelect: () => setTool("rectangle"),
            },
            {
              label: `${tool === "lasso" ? "✓ " : ""}Lasso selection (L)`,
              onSelect: () => setTool("lasso"),
            },
          ]}
        />
      )}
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
                {days.map((day) => (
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
                    onPointerLeave={(event) => {
                      if (
                        useSelectionStore.getState().hover?.day === day.id &&
                        !isDetailTileTarget(event.relatedTarget)
                      ) {
                        setHover(null);
                      }
                    }}
                    key={day.id}
                  >
                    {day.id.toUpperCase()}
                  </button>
                ))}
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
              {(
                [
                  ["Protein", "protein"],
                  ["Carbs", "carbs"],
                  ["Fat", "fat"],
                ] as const
              ).map(([label, key]) => (
                <Macro
                  key={key}
                  name={label}
                  value={`${format(dayTotals[key])}${targets ? ` / ${targets[key]}` : ""} g`}
                  note=""
                  progress={percent(dayTotals[key], targets?.[key])}
                  color={key}
                />
              ))}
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
      <PlannerTiles items={displayedItems} />
      {historyOpen && <HistoryPanel close={() => setHistoryOpen(false)} />}
      <section className="food-tray card">
        <div className="tray-title">
          <h2>A little of what you love</h2>
          <p>
            Drag foods or saved meals into your week. Click an item to select it, double-click to
            edit. Drag on empty space to select several with a rectangle (R) or a lasso (L): hold
            Shift to add, Alt to remove, Ctrl to invert. Space+drag pans, Ctrl+wheel zooms.
            Right-click for more, and press ? for every shortcut.
          </p>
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
          <button onClick={() => go("explorer")}>View all foods →</button>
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
                onPointerLeave={(event) => {
                  if (
                    useSelectionStore.getState().hover?.foodId === food.id &&
                    !isDetailTileTarget(event.relatedTarget)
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
                  onPointerLeave={(event) => {
                    if (
                      useSelectionStore.getState().hover?.mealId === meal.id &&
                      !isDetailTileTarget(event.relatedTarget)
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
      {portionResize.preview && (
        <div
          className="drag-ghost portion-resize-ghost"
          style={{
            left: portionResize.preview.x + 14,
            top: portionResize.preview.y + 14,
          }}
        >
          Preview: {format(portionResize.preview.grams)} g
        </div>
      )}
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
