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
