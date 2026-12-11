import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export type MenuItem = {
  label: string;
  onSelect?: () => void; // a leaf item runs this, then the menu closes
  disabled?: boolean;
  danger?: boolean; // drawn in the accent text colour (Delete)
  submenu?: MenuItem[]; // an item with a submenu opens it instead (click, hover or ArrowRight)
};

// One level of the menu. Used for the main menu and, inside it, for each submenu.
function Menu({
  items,
  close,
  className,
  autoFocus,
}: {
  items: MenuItem[];
  close: () => void;
  className: string;
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null); // which item's submenu is open
  const ref = useRef<HTMLDivElement>(null);
  const [flip, setFlip] = useState(false); // submenus open to the left near the window's right edge

  // The buttons of THIS level only (a submenu's buttons are inside a nested role="menu").
  const buttons = () =>
    [...(ref.current?.querySelectorAll<HTMLButtonElement>(":scope > * > [role=menuitem], :scope > [role=menuitem]") ?? [])]
      .filter((button) => !button.disabled);

  useEffect(() => {
    if (autoFocus) buttons()[0]?.focus();
    const rect = ref.current?.getBoundingClientRect();
    if (rect) setFlip(rect.right + 220 > window.innerWidth);
  }, []);

  // Arrow keys move between items, Right opens a submenu, Left closes it, Enter activates
  // (a focused <button> does that by itself, through its click).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).closest("[role=menu]") !== ref.current) {
      return; // the event belongs to a submenu, which handles it itself
    }
    const list = buttons();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (i: number) => list[(i + list.length) % list.length]?.focus();
    if (e.key === "ArrowDown") focusAt(at + 1);
    else if (e.key === "ArrowUp") focusAt(at < 0 ? -1 : at - 1);
    else if (e.key === "Home") focusAt(0);
    else if (e.key === "End") focusAt(-1);
    else if (e.key === "ArrowRight" && at >= 0) {
      const index = items.findIndex((item) => item.label === list[at].dataset.label);
      if (items[index]?.submenu) setOpen(index);
    } else if (e.key === "ArrowLeft" && open !== null) {
      const parent = open;
      setOpen(null);
      requestAnimationFrame(() => buttons().find((b) => b.dataset.label === items[parent].label)?.focus());
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className={className} role="menu" ref={ref} onKeyDown={onKeyDown}>
      {items.map((item, index) => (
        <div className="menu-row" key={item.label}>
          <button
            role="menuitem"
            className={item.danger ? "menu-danger" : undefined}
            data-label={item.label}
            disabled={item.disabled}
            aria-haspopup={item.submenu ? "menu" : undefined}
            aria-expanded={item.submenu ? open === index : undefined}
            onMouseEnter={() => item.submenu && !item.disabled && setOpen(index)}
            onClick={() => {
              if (item.submenu) return setOpen(index);
              item.onSelect?.();
              close();
            }}
          >
            {item.label}
            {item.submenu && <span aria-hidden="true">›</span>}
          </button>
          {item.submenu && open === index && (
            <Menu
              items={item.submenu}
              close={close}
              className={`context-menu context-submenu ${flip ? "flip" : ""}`}
              autoFocus={open !== null}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// A context menu at the pointer (F22). It stays inside the window, and closes on Escape, an outside
// click, a scroll or a resize. Everything is a real <button>, so it works with the keyboard.
export function ContextMenu({
  x,
  y,
  items,
  close,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });

  // Measure the menu after it is drawn, then pull it back inside the window if it sticks out.
  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(x, window.innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - box.height - 8)),
    });
  }, [x, y]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // marks Escape as used, so the Planner doesn't also clear the selection
      close();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close(); // a click anywhere else
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", close, true); // any scrolling, also inside containers
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [close]);

  // Drawn at the top of the app: inside a moved or animated parent, "position: fixed" would be
  // measured from that parent instead of the window.
  return createPortal(
    <div ref={ref} className="context-root" style={position} onContextMenu={(e) => e.preventDefault()}>
      <Menu items={items} close={close} className="context-menu" autoFocus />
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}
