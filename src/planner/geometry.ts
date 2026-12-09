// Pure maths for the planner's gestures. No React and no DOM here, so it can be tested in Node.

export type View = { x: number; y: number; zoom: number }; // the planner's pan (x, y in px) and zoom

export const MIN_ZOOM = 0.5; // 50%
export const MAX_ZOOM = 2; // 200%
export const RESET_VIEW: View = { x: 0, y: 0, zoom: 1 };

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

// Zooms so that the point (px, py) stays under the pointer.
// The point is measured from the top-left corner of the viewport (the clipping box).
// The content is drawn with `translate(x, y) scale(zoom)` from its top-left corner, so a point of
// the content at (cx, cy) appears at (x + cx * zoom, y + cy * zoom). We keep that equal to (px, py).
export function zoomAround(view: View, newZoom: number, px: number, py: number): View {
  const zoom = clamp(newZoom, MIN_ZOOM, MAX_ZOOM);
  const cx = (px - view.x) / view.zoom; // the content point under the pointer
  const cy = (py - view.y) / view.zoom;
  return { zoom, x: px - cx * zoom, y: py - cy * zoom };
}

// ---- Rectangles, for rubber-band selection. All in SCREEN coordinates (clientX / clientY). ----

export type Rect = { left: number; top: number; right: number; bottom: number };

// A rectangle from two corners, whichever way the user dragged.
export const rectFromPoints = (x1: number, y1: number, x2: number, y2: number): Rect => ({
  left: Math.min(x1, x2),
  top: Math.min(y1, y2),
  right: Math.max(x1, x2),
  bottom: Math.max(y1, y2),
});

// Two rectangles touch when they overlap on both axes. Because both are in screen coordinates
// (from getBoundingClientRect), it does not matter how far the grid is zoomed or panned.
export const rectsIntersect = (a: Rect, b: Rect) =>
  a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;

// The part of `box` that is inside `clip`, or null when they do not overlap.
export function clipRect(box: Rect, clip: Rect): Rect | null {
  const clipped = {
    left: Math.max(box.left, clip.left),
    top: Math.max(box.top, clip.top),
    right: Math.min(box.right, clip.right),
    bottom: Math.min(box.bottom, clip.bottom),
  };
  return clipped.left < clipped.right && clipped.top < clipped.bottom ? clipped : null;
}

// ---- Lasso: a free-hand polygon. ----

export type Point = { x: number; y: number };

export const rectCenter = (rect: Rect): Point => ({
  x: (rect.left + rect.right) / 2,
  y: (rect.top + rect.bottom) / 2,
});

export function itemInSelectionArea(
  item: Rect,
  tool: "rectangle" | "lasso",
  rectangle: Rect,
  path: Point[],
): boolean {
  return tool === "rectangle"
    ? rectsIntersect(rectangle, item)
    : pointInPolygon(rectCenter(item), path);
}

// Ray casting: draw a line from the point to the right and count how many polygon edges it crosses.
// An odd number of crossings means the point is inside. A polygon needs at least 3 corners.
export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    // Does the edge a-b cross the horizontal line at point.y, to the right of the point?
    const crosses =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

// ---- Selection modifiers, shared by the rectangle and the lasso. ----

export type SelectionMode = "replace" | "add" | "subtract" | "invert";

// No modifier = replace, Shift = add, Alt = subtract, Ctrl/Cmd = invert.
export function modeFromEvent(e: {
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): SelectionMode {
  if (e.ctrlKey || e.metaKey) return "invert";
  if (e.altKey) return "subtract";
  if (e.shiftKey) return "add";
  return "replace";
}

// What the selection becomes, given the selection from before the gesture and the ids it touched.
export function combineSelection(previous: string[], hits: string[], mode: SelectionMode): string[] {
  switch (mode) {
    case "replace":
      return [...new Set(hits)];
    case "add":
      return [...new Set([...previous, ...hits])];
    case "subtract":
      return previous.filter((id) => !hits.includes(id));
    case "invert": {
      // Touched items that were selected leave; touched items that weren't selected join.
      const touched = new Set(hits);
      return [...previous.filter((id) => !touched.has(id)), ...[...touched].filter((id) => !previous.includes(id))];
    }
  }
}

// ---- Keeping the zoomed grid reachable ----

// Keeps the pan inside what exists. `vw` x `vh` is the clipping box (the viewport), `cw` x `ch` the
// grid at 100%. When the zoomed grid is bigger than the box, you can pan until its edges reach the
// box's edges (so you can slide to every part, and never off into empty space). When it is smaller
// (zoomed out), it stays fully inside the box.
export function clampView(view: View, vw: number, vh: number, cw: number, ch: number): View {
  const axis = (position: number, box: number, content: number) =>
    content >= box ? clamp(position, box - content, 0) : clamp(position, 0, box - content);
  return {
    zoom: view.zoom,
    x: axis(view.x, vw, cw * view.zoom),
    y: axis(view.y, vh, ch * view.zoom),
  };
}
