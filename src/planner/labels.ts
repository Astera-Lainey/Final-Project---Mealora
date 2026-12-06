// The wording of the History panel. Pure functions of plain strings, so they can be tested.
// "Mon lunch" = a day and a slot, as the planner calls them.
import type { Day, Slot } from "../types";

const where = (day: Day, slot: Slot) => `${day} ${slot}`;

// One name, or a count: "Banana" / "3 items".
const what = (names: string[]) => (names.length === 1 ? names[0] : `${names.length} items`);

export const addedLabel = (name: string, day: Day, slot: Slot) =>
  `Added ${name} to ${where(day, slot)}`;

export const addedOneMoreLabel = (name: string, day: Day, slot: Slot) =>
  `Added one more ${name} to ${where(day, slot)}`;

export const addedMealLabel = (meal: string, day: Day, slot: Slot) =>
  `Added meal ${meal} to ${where(day, slot)}`;

export const pastedLabel = (names: string[], day: Day, slot: Slot) =>
  `Pasted ${what(names)} into ${where(day, slot)}`;

export const movedLabel = (names: string[], day: Day, slot: Slot) =>
  `Moved ${what(names)} to ${where(day, slot)}`;

export const duplicatedLabel = (names: string[], day: Day, slot: Slot | "same") =>
  slot === "same"
    ? `Duplicated ${what(names)} to ${day}`
    : `Duplicated ${what(names)} to ${where(day, slot)}`;

export const removedLabel = (names: string[]) => `Removed ${what(names)}`;

export const clearedLabel = (day: Day, slot: Slot) => `Cleared ${where(day, slot)}`;

export const portionLabel = (name: string, from: number, to: number) =>
  `Portion of ${name}: ${from} g → ${to} g`;
