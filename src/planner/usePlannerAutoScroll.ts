import { useCallback, useEffect, useRef } from "react";

const EDGE_SIZE = 64;
const MAX_SCROLL_SPEED = 20;

export function edgeScrollDelta(position: number, start: number, end: number): number {
  const ramp = (distance: number) =>
    Math.min(MAX_SCROLL_SPEED, Math.max(3, Math.ceil((distance / EDGE_SIZE) * MAX_SCROLL_SPEED)));
  if (position < start + EDGE_SIZE) return -ramp(start + EDGE_SIZE - position);
  if (position > end - EDGE_SIZE) return ramp(position - (end - EDGE_SIZE));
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

    const scrollable = scrollableAtPoint(point.x, point.y);
    if (scrollable) {
      const box = scrollable.getBoundingClientRect();
      const delta = edgeScrollDelta(point.y, box.top, box.bottom);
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
