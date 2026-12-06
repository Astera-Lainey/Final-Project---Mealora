import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clamp,
  MAX_ZOOM,
  MIN_ZOOM,
  rectFromPoints,
  rectsIntersect,
  zoomAround,
} from "../src/planner/geometry.ts";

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
