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
  usePlanStore.setState({ items: [], label: "Start", past: [], future: [] });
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

test("committing the same portion again adds no duplicate undo step", () => {
  const [a] = fill();
  const initialSteps = plan().past.length;
  plan().setPortion(a, 80); // the input blur commits the draft
  const committedSteps = plan().past.length;
  plan().setPortion(a, 80); // Apply changes after blur is an idempotent confirmation
  assert.equal(committedSteps, initialSteps + 1);
  assert.equal(plan().past.length, committedSteps);
  plan().undo();
  assert.equal(plan().items.find((item) => item.id === a)?.grams, 50);
  plan().redo();
  assert.equal(plan().items.find((item) => item.id === a)?.grams, 80);
});

test("addItems with no ingredients adds no undo step", () => {
  fill();
  const steps = plan().past.length;
  plan().addItems("Mon", "dinner", []);
  assert.equal(plan().past.length, steps);
});

test("addItems adds a batch in one undo step and merges existing foods", () => {
  plan().addItem("Mon", "lunch", "rice", 100);
  const steps = plan().past.length;
  plan().addItems("Mon", "lunch", [
    { foodId: "rice", grams: 50 },
    { foodId: "beans", grams: 80 },
  ]);
  assert.equal(plan().past.length, steps + 1);
  assert.equal(plan().items.length, 2);
  assert.equal(plan().items.find((item) => item.foodId === "rice")?.grams, 150);
  plan().undo();
  assert.equal(plan().items.length, 1);
  assert.equal(plan().items[0].grams, 100);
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

// ---- moveItems / duplicateItems (Task 8) ----

test("moveItems moves a whole group in ONE undo step and keeps the ids", () => {
  const [a, b, c] = fill();
  const steps = plan().past.length;
  plan().moveItems([a, b], "Fri", "dinner");
  assert.equal(plan().past.length, steps + 1);
  const at = (id: string) => plan().items.find((item) => item.id === id)!;
  assert.deepEqual([at(a).day, at(a).slot], ["Fri", "dinner"]);
  assert.deepEqual([at(b).day, at(b).slot], ["Fri", "dinner"]);
  assert.deepEqual([at(c).day, at(c).slot], ["Tue", "dinner"]); // untouched
  plan().undo();
  assert.deepEqual([at(a).day, at(a).slot], ["Mon", "breakfast"]); // one undo puts both back
  assert.deepEqual([at(b).day, at(b).slot], ["Mon", "lunch"]);
});

test("moveItems into the slot where everything already is adds no undo step", () => {
  const [a] = fill();
  const steps = plan().past.length;
  plan().moveItems([a], "Mon", "breakfast");
  plan().moveItems([], "Wed", "snack");
  plan().moveItems(["nothing"], "Wed", "snack");
  assert.equal(plan().past.length, steps);
});

test("moveItems merges the same food in the same slot", () => {
  plan().addItem("Mon", "lunch", "rice", 100);
  plan().addItem("Tue", "lunch", "rice", 50);
  plan().addItem("Wed", "lunch", "rice", 25);
  const [a, b, c] = plan().items.map((item) => item.id);
  plan().moveItems([b, c], "Mon", "lunch"); // all three rice items end up together
  assert.equal(plan().items.length, 1);
  assert.equal(plan().items[0].grams, 175);
  assert.equal(plan().items[0].id, a);
});

test("duplicateItems copies a group with new ids, leaves the originals, one undo step", () => {
  const [a, b] = fill();
  const steps = plan().past.length;
  plan().duplicateItems([a, b], "Sat", "snack");
  assert.equal(plan().past.length, steps + 1);
  assert.equal(plan().items.length, 5);
  const copies = plan().items.filter((item) => item.day === "Sat");
  assert.equal(copies.length, 2);
  assert.ok(copies.every((copy) => copy.id !== a && copy.id !== b)); // new ids
  assert.deepEqual(
    plan().items.filter((item) => [a, b].includes(item.id)).map((item) => item.day),
    ["Mon", "Mon"], // the originals stayed
  );
  plan().undo();
  assert.equal(plan().items.length, 3);
});

test("duplicateItems merges a copy into the same food already in that slot", () => {
  const [a] = fill();
  plan().duplicateItems([a], "Mon", "breakfast"); // copy lands on its original: 50 g + 50 g
  assert.equal(plan().items.find((item) => item.id === a)!.grams, 100);
  assert.equal(plan().items.length, 3);
});

test("duplicateItems with unknown ids adds no undo step", () => {
  fill();
  const steps = plan().past.length;
  plan().duplicateItems(["nothing"], "Mon", "lunch");
  assert.equal(plan().past.length, steps);
});

// ---- Reordering with an index (Task 9) ----

// The foods of one slot, in order.
const slotOrder = (day: string, slot: string) =>
  plan()
    .items.filter((item) => item.day === day && item.slot === slot)
    .map((item) => item.foodId);

function fillLunch() {
  plan().addItem("Mon", "lunch", "x", 10);
  plan().addItem("Tue", "dinner", "other", 10); // another slot in between, to prove it is skipped
  plan().addItem("Mon", "lunch", "y", 10);
  plan().addItem("Mon", "lunch", "z", 10);
  return plan().items.filter((item) => item.slot === "lunch").map((item) => item.id);
}

test("moveItems with an index reorders inside a slot, in one undo step", () => {
  const [, , z] = fillLunch();
  const steps = plan().past.length;
  plan().moveItems([z], "Mon", "lunch", 0); // z to the front
  assert.deepEqual(slotOrder("Mon", "lunch"), ["z", "x", "y"]);
  assert.equal(plan().past.length, steps + 1);
  plan().undo();
  assert.deepEqual(slotOrder("Mon", "lunch"), ["x", "y", "z"]);
});

test("moveItems with an index at the end puts the item last", () => {
  const [x] = fillLunch();
  plan().moveItems([x], "Mon", "lunch", 2); // index counts the OTHER items (y, z): 2 = the end
  assert.deepEqual(slotOrder("Mon", "lunch"), ["y", "z", "x"]);
});

test("a reorder that changes nothing adds no undo step", () => {
  const [x, y] = fillLunch();
  const steps = plan().past.length;
  plan().moveItems([x], "Mon", "lunch", 0); // x is already first
  plan().moveItems([y], "Mon", "lunch", 1); // y is already second
  assert.equal(plan().past.length, steps);
});

test("moveItems inserts between the items of another slot", () => {
  fillLunch();
  plan().addItem("Wed", "lunch", "a", 10);
  plan().addItem("Wed", "lunch", "b", 10);
  const x = plan().items.find((item) => item.foodId === "x")!.id;
  plan().moveItems([x], "Wed", "lunch", 1); // between a and b
  assert.deepEqual(slotOrder("Wed", "lunch"), ["a", "x", "b"]);
  assert.deepEqual(slotOrder("Mon", "lunch"), ["y", "z"]);
});

test("a group moves together, in order, at the index", () => {
  const [x, y] = fillLunch();
  plan().addItem("Fri", "snack", "s1", 10);
  plan().addItem("Fri", "snack", "s2", 10);
  plan().moveItems([x, y], "Fri", "snack", 1);
  assert.deepEqual(slotOrder("Fri", "snack"), ["s1", "x", "y", "s2"]);
});

test("duplicateItems with an index inserts the copies there", () => {
  const [x] = fillLunch();
  plan().addItem("Sat", "dinner", "p", 10);
  plan().addItem("Sat", "dinner", "q", 10);
  plan().duplicateItems([x], "Sat", "dinner", 1);
  assert.deepEqual(slotOrder("Sat", "dinner"), ["p", "x", "q"]);
  assert.deepEqual(slotOrder("Mon", "lunch"), ["x", "y", "z"]); // the original stayed
});

test("an index into an empty slot just places the item there", () => {
  const [x] = fillLunch();
  plan().moveItems([x], "Thu", "breakfast", 0);
  assert.deepEqual(slotOrder("Thu", "breakfast"), ["x"]);
});

test("duplicateItems with \"same\" keeps each copy in its own slot, in ONE undo step", () => {
  const [a, b] = fill(); // a: Mon breakfast, b: Mon lunch
  const steps = plan().past.length;
  plan().duplicateItems([a, b], "Thu", "same");
  assert.equal(plan().past.length, steps + 1);
  assert.deepEqual(slotOrder("Thu", "breakfast"), ["oats"]);
  assert.deepEqual(slotOrder("Thu", "lunch"), ["rice"]);
});

// ---- History labels and jumpTo (Task 11) ----

const labelsOldestFirst = () => [...plan().past.map((e) => e.label), plan().label];

test("every action stores the label it was given", () => {
  plan().addItem("Mon", "lunch", "rice", 100, "Added Rice to Mon lunch");
  const id = plan().items[0].id;
  plan().setPortion(id, 150, "Portion of Rice: 100 g → 150 g");
  plan().moveItems([id], "Tue", "dinner", undefined, "Moved Rice to Tue dinner");
  plan().duplicateItems([id], "Wed", "same", undefined, "Duplicated Rice to Wed");
  plan().removeItem(id, "Removed Rice");
  assert.deepEqual(labelsOldestFirst(), [
    "Start",
    "Added Rice to Mon lunch",
    "Portion of Rice: 100 g → 150 g",
    "Moved Rice to Tue dinner",
    "Duplicated Rice to Wed",
    "Removed Rice",
  ]);
});

test("an action without a label gets a general one", () => {
  plan().addItem("Mon", "lunch", "rice", 100);
  assert.equal(plan().label, "Added an item");
});

test("undo and redo move the label with the items", () => {
  plan().addItem("Mon", "lunch", "rice", 100, "A");
  plan().addItem("Mon", "lunch", "fish", 100, "B");
  plan().undo();
  assert.equal(plan().label, "A");
  plan().redo();
  assert.equal(plan().label, "B");
});

test("jumpTo goes to any point in ONE step, and redo still works afterwards", () => {
  plan().addItem("Mon", "lunch", "a", 10, "one");
  plan().addItem("Mon", "lunch", "b", 10, "two");
  plan().addItem("Mon", "lunch", "c", 10, "three");
  // The history is now: Start, one, two, three (index 3 is the current point).
  plan().jumpTo(1);
  assert.equal(plan().label, "one");
  assert.deepEqual(slotOrder("Mon", "lunch"), ["a"]);
  assert.equal(plan().past.length, 1);
  assert.equal(plan().future.length, 2);
  plan().redo(); // the next point after "one" is "two"
  assert.equal(plan().label, "two");
  plan().jumpTo(3); // forward, to "three"
  assert.equal(plan().label, "three");
  plan().jumpTo(0); // all the way back to the start
  assert.deepEqual(plan().items, []);
  plan().undo(); // nothing before the start
  assert.equal(plan().label, "Start");
});

test("jumpTo the current point, or outside the history, does nothing", () => {
  plan().addItem("Mon", "lunch", "a", 10, "one");
  const before = plan();
  plan().jumpTo(1); // the current point
  plan().jumpTo(-1);
  plan().jumpTo(99);
  assert.equal(plan().past.length, before.past.length);
  assert.equal(plan().label, "one");
});

test("jumpTo drops selected ids that are not in the new point", () => {
  plan().addItem("Mon", "lunch", "a", 10, "one");
  plan().addItem("Mon", "lunch", "b", 10, "two");
  const [a, b] = plan().items.map((item) => item.id);
  useSelectionStore.getState().select([a, b], "replace");
  plan().jumpTo(1);
  assert.deepEqual(selected(), [a]);
});
