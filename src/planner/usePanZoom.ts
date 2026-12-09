import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { clampView, MAX_ZOOM, MIN_ZOOM, RESET_VIEW, zoomAround, type View } from "./geometry.ts";
import { isTypingTarget } from "./keys.ts";

// Pan and zoom of the planner grid (F13).
//
// Where the state lives: `view` is local React state of the Planner (this hook runs inside it).
// It is only about how the grid is DRAWN, not about the plan, so it is not saved, not undoable and
// not shared. If a minimap needs it later, it can move into a small UI store.
// A gesture's in-progress data (where the drag started) lives in the `pan` ref.
export function usePanZoom() {
  const [view, setView] = useState<View>(RESET_VIEW);
  const [panning, setPanning] = useState(false); // for the "grabbing" cursor
  const [spaceHeld, setSpaceHeld] = useState(false); // for the "grab" cursor
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef(view); // the latest view, readable inside event handlers
  viewRef.current = view;
  const spaceRef = useRef(false);
  const hovering = useRef(false); // is the pointer over the grid? (Space only scrolls the page then)
  const pan = useRef<{ pointerId: number; startX: number; startY: number; from: View } | null>(
    null,
  );
  const justPanned = useRef(false); // swallows the click that follows a pan

  // Keeps a view reachable: the sizes are read from the page at the moment of use. The grid at
  // 100% is the canvas (its layout size ignores the transform), the clipping box is the viewport.
  const keepInside = (v: View): View => {
    const box = viewportRef.current;
    const canvas = box?.firstElementChild as HTMLElement | null;
    if (!box || !canvas) return v;
    return clampView(v, box.clientWidth, box.clientHeight, canvas.offsetWidth, canvas.offsetHeight);
  };

  // Ctrl/Cmd + wheel zooms around the pointer. The listener is added by hand with
  // { passive: false }, because React's onWheel is passive and could not call preventDefault().
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) {
        // A plain wheel (or a trackpad swipe) slides the zoomed grid. Shift + wheel slides sideways.
        // When the grid is not zoomed in, or is already at its edge, the page scrolls as usual.
        // A plain wheel over a cell that can still scroll scrolls that cell (and stops there:
        // the cell has overscroll-behavior: contain).
        const cell = (e.target as Element).closest<HTMLElement>(".cell-scroll");
        if (cell && !e.shiftKey && cell.scrollHeight > cell.clientHeight) {
          const atTop = cell.scrollTop <= 0;
          const atEnd = cell.scrollTop + cell.clientHeight >= cell.scrollHeight - 1;
          if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atEnd)) return; // native scrolling
        }
        const v = viewRef.current;
        if (v.zoom <= 1) return;
        const lines = e.deltaMode === 1 ? 16 : 1; // some mice report lines, not pixels
        const sideways = e.shiftKey && e.deltaX === 0;
        const next = keepInside({
          ...v,
          x: v.x - (sideways ? e.deltaY : e.deltaX) * lines,
          y: v.y - (sideways ? 0 : e.deltaY) * lines,
        });
        if (next.x === v.x && next.y === v.y) return; // nothing to slide: let the page scroll
        e.preventDefault();
        setView(next);
        return;
      }
      e.preventDefault(); // stop the browser's own page zoom
      const rect = el.getBoundingClientRect();
      setView((v) =>
        keepInside(
          zoomAround(v, v.zoom * Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top),
        ),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Tracks the Space key, and cancels a pan with Escape.
  useEffect(() => {
    const setSpace = (held: boolean) => {
      spaceRef.current = held;
      setSpaceHeld(held);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !isTypingTarget(e.target)) {
        if (hovering.current) e.preventDefault(); // don't scroll the page while panning
        if (!e.repeat) setSpace(true);
      } else if (e.key === "Escape" && pan.current) {
        e.preventDefault(); // tells the Planner's own Escape shortcut that this one was used up
        setView(pan.current.from); // back to where the gesture started
        pan.current = null;
        setPanning(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => e.code === "Space" && setSpace(false);
    const onBlur = () => setSpace(false); // the key-up would never arrive
    window.addEventListener("keydown", onKeyDown, true); // capture phase: runs before the Planner's
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Pointer events for panning. Each returns true when it handled the event.
  const beginPan = (e: PointerEvent<HTMLElement>): boolean => {
    const middle = e.button === 1;
    if (!middle && !(e.button === 0 && spaceRef.current)) return false;
    e.preventDefault(); // the middle button would otherwise start the browser's auto-scroll
    e.currentTarget.setPointerCapture(e.pointerId); // keep receiving events outside the grid
    pan.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, from: viewRef.current };
    setPanning(true);
    return true;
  };

  const movePan = (e: PointerEvent<HTMLElement>): boolean => {
    const p = pan.current;
    if (!p || p.pointerId !== e.pointerId) return false;
    setView(
      keepInside({ ...p.from, x: p.from.x + e.clientX - p.startX, y: p.from.y + e.clientY - p.startY }),
    );
    return true;
  };

  const endPan = (e: PointerEvent<HTMLElement>): boolean => {
    const p = pan.current;
    if (!p || p.pointerId !== e.pointerId) return false;
    pan.current = null;
    setPanning(false);
    justPanned.current = true;
    return true;
  };

  // pointercancel (the browser took the gesture over): restore the view from before the pan.
  const cancelPan = (e: PointerEvent<HTMLElement>): boolean => {
    const p = pan.current;
    if (!p || p.pointerId !== e.pointerId) return false;
    setView(p.from);
    pan.current = null;
    setPanning(false);
    return true;
  };

  // Used in onClickCapture: true once, for the click that ends a pan.
  const swallowClick = (): boolean => {
    const was = justPanned.current;
    justPanned.current = false;
    return was;
  };

  // The buttons zoom around the centre of the viewport.
  const zoomBy = useCallback((factor: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 0;
    const cy = rect ? rect.height / 2 : 0;
    setView((v) => {
      const box = viewportRef.current;
      const canvas = box?.firstElementChild as HTMLElement | null;
      const next = zoomAround(v, v.zoom * factor, cx, cy);
      return box && canvas
        ? clampView(next, box.clientWidth, box.clientHeight, canvas.offsetWidth, canvas.offsetHeight)
        : next;
    });
  }, []);
  const reset = useCallback(() => setView(RESET_VIEW), []);
  const autoPanVertical = useCallback((deltaY: number): boolean => {
    const current = viewRef.current;
    const next = keepInside({ ...current, y: current.y + deltaY });
    if (next.y === current.y) return false;
    viewRef.current = next;
    setView(next);
    return true;
  }, []);

  return {
    view,
    viewportRef,
    panning,
    spaceHeld,
    canZoomIn: view.zoom < MAX_ZOOM,
    canZoomOut: view.zoom > MIN_ZOOM,
    zoomIn: () => zoomBy(1.25),
    zoomOut: () => zoomBy(1 / 1.25),
    reset,
    autoPanVertical,
    beginPan,
    movePan,
    endPan,
    cancelPan,
    swallowClick,
    setHovering: (value: boolean) => (hovering.current = value),
    isSpaceHeld: () => spaceRef.current, // lets item drags stay out of the way of Space+drag
  };
}
