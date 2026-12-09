import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

// One cell of the weekly planner. The outer box keeps the border, the fixed height and the
// "more below" fade; the inner box (.cell-scroll) is the part that scrolls.
export function PlannerCell({
  cellKey,
  className,
  hoveredDay,
  children,
}: {
  cellKey: string;
  className: string;
  hoveredDay?: boolean;
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false); // is there content below the visible part?

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  }, []);

  useLayoutEffect(update); // the content changes with every render
  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update]);

  return (
    <div
      className={`cell ${className} ${more ? "has-more" : ""}`}
      data-cell={cellKey}
      data-hovered-day={hoveredDay ? true : undefined}
    >
      <div className="cell-scroll" ref={scroller} onScroll={update}>
        {children}
      </div>
    </div>
  );
}
