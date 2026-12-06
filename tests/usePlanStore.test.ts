import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

// The plan store saves to localStorage, which Node doesn't have: a tiny in-memory one stands in.
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
  },
});

// Imported after the stand-in exists, because the store reads localStorage when it is created.
const { usePlanStore } = await import("../src/store/usePlanStore.ts");
const { useSelectionStore } = await import("../src/store/useSelectionStore.ts");

const plan = () => usePlanStore.getState();
const selected = () => useSelectionStore.getState().selectedIds;

beforeEach(() => {
  usePlanStore.setState({ items: [], past: [], future: [] });
  useSelectionStore.setState({ selectedIds: [] });
});

// Three items in different places, added one by one: 3 undo steps.
function fill() {
  plan().addItem("Mon", "breakfast", "oats", 50);
  plan().addItem("Mon", "lunch", "rice", 150);
  plan().addItem("Tue", "dinner", "fish", 120);
  return plan().items.map((item) => item.id);
}

test("removeItem removes the item and deselects it", () => {
  const [a, b] = fill();
  useSelectionStore.getState().select([a, b], "replace");
  plan().removeItem(a);
  assert.equal(plan().items.length, 2);
  assert.deepEqual(selected(), [b]);
});

test("removeItems removes several items in one undo step and deselects them", () => {
  const [a, b, c] = fill();
  useSelectionStore.getState().select([a, b, c], "replace");
  const steps = plan().past.length;
  plan().removeItems([a, b]);
  assert.equal(plan().past.length, steps + 1);
  assert.deepEqual(selected(), [c]);
  plan().undo();
  assert.equal(plan().items.length, 3);
});

test("removing an id that doesn't exist adds no undo step", () => {
  fill();
  const steps = plan().past.length;
  plan().removeItem("nothing");
  plan().removeItems([]);
  assert.equal(plan().past.length, steps);
});

test("moveItem to where the item already is adds no undo step", () => {
  const [a] = fill();
  const steps = plan().past.length;
  plan().moveItem(a, "Mon", "breakfast");
  plan().moveItem("nothing", "Tue", "lunch");
  assert.equal(plan().past.length, steps);
});

test("moveItem to another slot is one undo step", () => {
  const [a] = fill();
  const steps = plan().past.length;
  plan().moveItem(a, "Wed", "snack");
  assert.equal(plan().past.length, steps + 1);
  assert.equal(plan().items.find((item) => item.id === a)?.day, "Wed");
});

test("moveItem merging into the same food deselects the id that disappeared", () => {
  plan().addItem("Mon", "lunch", "rice", 100);
  plan().addItem("Tue", "lunch", "rice", 100);
  const [a, b] = plan().items.map((item) => item.id);
  useSelectionStore.getState().select([a, b], "replace");
  plan().moveItem(b, "Mon", "lunch"); // rice meets rice: one item is left
  assert.equal(plan().items.length, 1);
  assert.deepEqual(selected(), [plan().items[0].id]);
});

test("setPortion with the same grams, or for an unknown id, adds no undo step", () => {
  const [a] = fill();
  const steps = plan().past.length;
  plan().setPortion(a, 50); // it already is 50 g
  plan().setPortion("nothing", 200);
  assert.equal(plan().past.length, steps);
});

test("setPortion with new grams is one undo step", () => {
  const [a] = fill();
  const steps = plan().past.length;
  plan().setPortion(a, 80);
  assert.equal(plan().past.length, steps + 1);
  assert.equal(plan().items[0].grams, 80);
});

test("addItems with no ingredients adds no undo step", () => {
  fill();
  const steps = plan().past.length;
  plan().addItems("Mon", "dinner", []);
  assert.equal(plan().past.length, steps);
});

test("undo deselects items that the undone version doesn't have, and keeps the others", () => {
  const [a, b, c] = fill(); // c was added last
  useSelectionStore.getState().select([a, c], "replace");
  plan().undo(); // c is gone
  assert.deepEqual(selected(), [a]);
  assert.ok(plan().items.some((item) => item.id === b));
});

test("redo deselects items that the redone version doesn't have", () => {
  const [a, b] = fill();
  plan().removeItem(b); // b is gone in the newest version
  plan().undo(); // b is back
  useSelectionStore.getState().select([a, b], "replace");
  plan().redo(); // b is gone again
  assert.deepEqual(selected(), [a]);
});
