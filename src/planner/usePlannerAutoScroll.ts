import { useCallback, useEffect, useRef } from "react";

const EDGE_SIZE = 64;
const MAX_SCROLL_SPEED = 20;

const CELL_EDGE_SIZE = 20; // planner cells scroll when the pointer is this close to their top/bottom
const CELL_MAX_SPEED = 8;

export function edgeScrollDelta(
  position: number,
  start: number,
  end: number,
  edge = EDGE_SIZE,
  maxSpeed = MAX_SCROLL_SPEED,
): number {
  const ramp = (distance: number) =>
    Math.min(maxSpeed, Math.max(2, Math.ceil((distance / edge) * maxSpeed)));
  if (position < start + edge) return -ramp(start + edge - position);
  if (position > end - edge) return ramp(position - (end - edge));
  return 0;
}

function scrollableAtPoint(x: number, y: number): HTMLElement | null {
  const target = document.elementFromPoint(x, y);
  let element = target instanceof HTMLElement ? target : target?.parentElement ?? null;
  while (element && element !== document.body) {
    const overflowY = getComputedStyle(element).overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
      element.scrollHeight > element.clientHeight
    ) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

export function usePlannerAutoScroll(autoPanCalendar: (deltaY: number) => boolean) {
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef<number | null>(null);

  const stop = useCallback(() => {
    pointer.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  const tick = useCallback(() => {
    frame.current = null;
    const point = pointer.current;
    if (!point) return;

    let moved = false;
    const pageHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
    );
    if (pageHeight > window.innerHeight) {
      const pageDelta = edgeScrollDelta(point.y, 0, window.innerHeight);
      if (pageDelta) {
        const before = window.scrollY;
        window.scrollBy(0, pageDelta);
        moved ||= window.scrollY !== before;
      }
    }

    const calendar = document.querySelector<HTMLElement>(".calendar-viewport");
    const calendarBox = calendar?.getBoundingClientRect();
    if (
      calendarBox &&
      point.x >= calendarBox.left &&
      point.x <= calendarBox.right &&
      point.y >= calendarBox.top &&
      point.y <= calendarBox.bottom
    ) {
      const delta = edgeScrollDelta(point.y, calendarBox.top, calendarBox.bottom);
      if (delta) moved = autoPanCalendar(-delta) || moved;
    }

    // A planner cell under the pointer scrolls near its own top/bottom edge (20 px), so items can
    // be dropped between hidden ones.
    const cellScroller = document
      .elementFromPoint(point.x, point.y)
      ?.closest<HTMLElement>(".cell-scroll");
    const cellScrolls = !!cellScroller && cellScroller.scrollHeight > cellScroller.clientHeight;
    const scrollable = cellScrolls ? cellScroller : scrollableAtPoint(point.x, point.y);
    if (scrollable) {
      const box = scrollable.getBoundingClientRect();
      const delta = cellScrolls
        ? edgeScrollDelta(point.y, box.top, box.bottom, CELL_EDGE_SIZE, CELL_MAX_SPEED)
        : edgeScrollDelta(point.y, box.top, box.bottom);
      if (delta) {
        const before = scrollable.scrollTop;
        scrollable.scrollTop = Math.max(
          0,
          Math.min(scrollable.scrollHeight - scrollable.clientHeight, before + delta),
        );
        moved ||= scrollable.scrollTop !== before;
      }
    }

    if (moved) frame.current = requestAnimationFrame(tick);
  }, [autoPanCalendar]);

  const update = useCallback(
    (x: number, y: number) => {
      pointer.current = { x, y };
      if (frame.current === null) frame.current = requestAnimationFrame(tick);
    },
    [tick],
  );

  useEffect(() => stop, [stop]);

  return { update, stop };
}
