// Names of saved meals. Pure functions, so they can be tested in Node.

export const MIN_MEAL_NAME = 2; // characters, after trimming
export const MEAL_NAME_LIMIT = 60;

// "" is allowed when saving (the meal then gets an automatic name); a typed name needs 2+ characters.
export function mealNameError(raw: string, { allowEmpty = false } = {}): string {
  const name = raw.trim();
  if (name === "") return allowEmpty ? "" : "Give the meal a name.";
  return name.length < MIN_MEAL_NAME ? `Use at least ${MIN_MEAL_NAME} characters.` : "";
}

// "Chicken breast & eggs + 3 more": the first two ingredients' short names, then how many more.
// `titles` are the short display names (e.g. "Chicken breast"), in the order they were picked.
export function autoMealName(titles: string[]): string {
  const [first, second, ...rest] = titles.map((title) => title.trim()).filter(Boolean);
  if (!first) return "My meal";
  if (!second) return first;
  const name = `${first} & ${second.charAt(0).toLowerCase()}${second.slice(1)}`;
  return rest.length > 0 ? `${name} + ${rest.length} more` : name;
}
