import { useEffect } from "react";

// EVERY keyboard and mouse shortcut of the app, in one place. Keep this list in step with the code.
const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: "Planner: edit",
    rows: [
      ["Ctrl/Cmd + Z", "Undo"],
      ["Ctrl/Cmd + Y  or  Ctrl/Cmd + Shift + Z", "Redo"],
      ["Delete  or  Backspace", "Delete the selected items"],
      ["Ctrl/Cmd + C", "Copy the selected items"],
      ["Ctrl/Cmd + V", "Paste into the cell under the pointer"],
      ["Double-click an item", "Edit its portion"],
      ["Right-click", "Context menu for an item, a selection or a cell"],
    ],
  },
  {
    title: "Planner: select",
    rows: [
      ["Click an item", "Select only that item"],
      ["Shift/Ctrl/Cmd + click an item", "Add it to, or remove it from, the selection"],
      ["Drag on empty space", "Select with a rectangle or a lasso"],
      ["R  /  L", "Rectangle / lasso tool"],
      ["Click or drag across days in the chart", "Select the items of those days"],
      ["Shift while selecting", "Add to the selection"],
      ["Alt while selecting", "Subtract from the selection"],
      ["Ctrl/Cmd while selecting", "Invert the touched items"],
      ["Esc", "Cancel a gesture, or clear the selection"],
    ],
  },
  {
    title: "Planner: move",
    rows: [
      ["Drag an item", "Move it (a selected item moves the whole selection)"],
      ["Alt/Option + drop", "Copy instead of move"],
      ["Esc while dragging", "Cancel the move"],
    ],
  },
  {
    title: "Planner: view",
    rows: [
      ["Ctrl/Cmd + mouse wheel", "Zoom around the pointer (50% – 200%)"],
      ["Space + drag  or  middle-button drag", "Pan the week"],
      ["0", "Reset the view"],
      ["?", "Show this list"],
    ],
  },
  {
    title: "Menus and dialogs",
    rows: [
      ["↑ ↓  Home  End", "Move through a menu"],
      ["→  /  ←", "Open / close a submenu"],
      ["Enter", "Choose the highlighted item"],
      ["Esc", "Close the menu, dialog or pop-up"],
    ],
  },
];

// The "?" list. A dialog: Escape closes it, and so does a click on the dark background.
export function ShortcutDialog({ close }: { close: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // marks Escape as used
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={close}>
      <div className="portion-modal shortcut-modal" onClick={(e) => e.stopPropagation()}>
        <button className="portion-close" onClick={close} aria-label="Close" autoFocus>
          ×
        </button>
        <p className="eyebrow">KEYBOARD &amp; MOUSE</p>
        <h2>Shortcuts</h2>
        {GROUPS.map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {group.rows.map(([keys, what]) => (
                <div key={keys}>
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section>
          <h3>Planner: colours</h3>
          <p className="planner-legend">
            <span className="dot dot-protein">Protein</span>
            <span className="dot dot-carbs">Carbs</span>
            <span className="dot dot-fat">Fat</span>
            <span>
              Card colour = main macro · bar = macro split · day bar = calories vs target · dark
              orange = today · orange ring = day shown on the right
            </span>
          </p>
        </section>
      </div>
    </div>
  );
}
