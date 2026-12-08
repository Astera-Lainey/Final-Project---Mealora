import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clamp,
  clampView,
  combineSelection,
  itemInSelectionArea,
  MAX_ZOOM,
  MIN_ZOOM,
  modeFromEvent,
  pointInPolygon,
  rectCenter,
  rectFromPoints,
  rectsIntersect,
  zoomAround,
} from "../src/planner/geometry.ts";
import { edgeScrollDelta } from "../src/planner/usePlannerAutoScroll.ts";

test("clamp keeps a value inside its limits", () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(clamp(2, 0, 3), 2);
});

test("zoomAround keeps the point under the pointer fixed", () => {
  const view = { x: 40, y: -20, zoom: 1 };
  const [px, py] = [300, 150];
  const before = { cx: (px - view.x) / view.zoom, cy: (py - view.y) / view.zoom };
  const next = zoomAround(view, 1.6, px, py);
  // The same content point is still under (px, py) after zooming.
  assert.ok(Math.abs(next.x + before.cx * next.zoom - px) < 1e-9);
  assert.ok(Math.abs(next.y + before.cy * next.zoom - py) < 1e-9);
  assert.equal(next.zoom, 1.6);
});

test("zoomAround never goes outside 50% - 200%", () => {
  assert.equal(zoomAround({ x: 0, y: 0, zoom: 1 }, 10, 0, 0).zoom, MAX_ZOOM);
  assert.equal(zoomAround({ x: 0, y: 0, zoom: 1 }, 0.01, 0, 0).zoom, MIN_ZOOM);
});

test("a cell found under the pointer stays the same cell at any zoom", () => {
  // The browser hit-tests the transformed page, so a drop lands in the cell drawn under the pointer.
  // Here: a cell at content x 200..300. After zooming around a point inside it, that point is
  // still inside the cell on screen.
  const view = zoomAround({ x: 0, y: 0, zoom: 1 }, 2, 250, 10);
  const screenLeft = view.x + 200 * view.zoom;
  const screenRight = view.x + 300 * view.zoom;
  assert.ok(screenLeft <= 250 && 250 <= screenRight);
});

test("rectFromPoints works in any drag direction", () => {
  assert.deepEqual(rectFromPoints(10, 50, 4, 20), { left: 4, top: 20, right: 10, bottom: 50 });
});

test("rectsIntersect: overlapping, touching and separate rectangles", () => {
  const box = { left: 0, top: 0, right: 10, bottom: 10 };
  assert.ok(rectsIntersect(box, { left: 5, top: 5, right: 20, bottom: 20 })); // overlap
  assert.ok(rectsIntersect(box, { left: 10, top: 0, right: 20, bottom: 10 })); // edges touch
  assert.ok(!rectsIntersect(box, { left: 11, top: 0, right: 20, bottom: 10 })); // apart
  assert.ok(!rectsIntersect(box, { left: 0, top: 11, right: 10, bottom: 20 }));
});

test("pointInPolygon: inside, outside, and a concave shape", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  assert.ok(pointInPolygon({ x: 5, y: 5 }, square));
  assert.ok(!pointInPolygon({ x: 15, y: 5 }, square));
  assert.ok(!pointInPolygon({ x: 5, y: -1 }, square));
  // An "L" shape: the notch at the top right is outside.
  const ell = [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 4, y: 6 },
    { x: 10, y: 6 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  assert.ok(pointInPolygon({ x: 2, y: 2 }, ell));
  assert.ok(pointInPolygon({ x: 8, y: 8 }, ell));
  assert.ok(!pointInPolygon({ x: 8, y: 2 }, ell));
});

test("pointInPolygon needs at least 3 corners", () => {
  assert.ok(!pointInPolygon({ x: 0, y: 0 }, [{ x: 0, y: 0 }, { x: 5, y: 5 }]));
});

test("rectCenter is the middle of the rectangle", () => {
  assert.deepEqual(rectCenter({ left: 0, top: 10, right: 10, bottom: 30 }), { x: 5, y: 20 });
});

test("rectangle selection includes only item bounds that intersect the drawn rectangle", () => {
  const selection = { left: 10, top: 10, right: 30, bottom: 30 };
  assert.ok(itemInSelectionArea({ left: 25, top: 25, right: 40, bottom: 40 }, "rectangle", selection, []));
  assert.ok(!itemInSelectionArea({ left: 31, top: 31, right: 40, bottom: 40 }, "rectangle", selection, []));
});

test("lasso selection checks each item's screen-space center", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  assert.ok(itemInSelectionArea({ left: 4, top: 4, right: 8, bottom: 8 }, "lasso", { left: 0, top: 0, right: 10, bottom: 10 }, square));
  assert.ok(!itemInSelectionArea({ left: 8, top: 8, right: 14, bottom: 14 }, "lasso", { left: 0, top: 0, right: 10, bottom: 10 }, square));
});

test("auto-scroll speed increases toward a scroll area's upper and lower edges", () => {
  assert.ok(edgeScrollDelta(5, 0, 400) < 0);
  assert.ok(edgeScrollDelta(395, 0, 400) > 0);
  assert.equal(edgeScrollDelta(200, 0, 400), 0);
});

test("modeFromEvent: Ctrl/Cmd invert, Alt subtract, Shift add, none replace", () => {
  const none = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
  assert.equal(modeFromEvent(none), "replace");
  assert.equal(modeFromEvent({ ...none, shiftKey: true }), "add");
  assert.equal(modeFromEvent({ ...none, altKey: true }), "subtract");
  assert.equal(modeFromEvent({ ...none, ctrlKey: true }), "invert");
  assert.equal(modeFromEvent({ ...none, metaKey: true }), "invert");
});

test("combineSelection applies each modifier", () => {
  const previous = ["a", "b"];
  const hits = ["b", "c"];
  assert.deepEqual(combineSelection(previous, hits, "replace"), ["b", "c"]);
  assert.deepEqual(combineSelection(previous, hits, "add"), ["a", "b", "c"]);
  assert.deepEqual(combineSelection(previous, hits, "subtract"), ["a"]);
  assert.deepEqual(combineSelection(previous, hits, "invert"), ["a", "c"]);
});

test("clampView lets a zoomed grid slide to every edge, and no further", () => {
  // A 1000 x 400 box showing a 1000 x 400 grid at 200%: the grid is 2000 x 800.
  const zoomed = { x: 0, y: 0, zoom: 2 };
  assert.deepEqual(clampView({ ...zoomed, x: 50, y: 30 }, 1000, 400, 1000, 400), { zoom: 2, x: 0, y: 0 }); // no gap at the top-left
  assert.deepEqual(clampView({ ...zoomed, x: -5000, y: -5000 }, 1000, 400, 1000, 400), {
    zoom: 2,
    x: -1000, // the right edge of the grid reaches the right edge of the box
    y: -400,
  });
  assert.deepEqual(clampView({ ...zoomed, x: -300, y: -100 }, 1000, 400, 1000, 400), { zoom: 2, x: -300, y: -100 }); // inside: unchanged
});

test("clampView keeps a zoomed-out grid inside the box", () => {
  const out = clampView({ x: -50, y: 900, zoom: 0.5 }, 1000, 400, 1000, 400);
  assert.deepEqual(out, { zoom: 0.5, x: 0, y: 200 }); // 500 x 200 grid: room for 500 and 200
});
