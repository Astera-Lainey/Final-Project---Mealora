// How a food is presented: its picture, macro split, tidy name and variant group.
// Nothing here changes the stored data. Tested by tests/foodDisplay.test.ts.
import { brands, imageRules, keepCapitalised } from "./data/foodImages.ts";
import type { Food } from "./types.ts";

export type MacroKey = "protein" | "carbs" | "fat";
export type Shares = Record<MacroKey, number>; // each from 0 to 1, adding up to 1
export type Tone = MacroKey | "balanced" | "none";

export const macroKeys: MacroKey[] = ["protein", "carbs", "fat"];

type Nutrition = Pick<Food, "kcal" | "protein" | "carbs" | "fat">;

const safe = (grams: number | undefined) => (grams && grams > 0 ? grams : 0);
const hasNoCalories = (food: Nutrition) => Math.round(food.kcal || 0) === 0;

// Each macro's share of the calories that come from macros. Null when there is nothing to split.
export function macroSplit(food: Nutrition): Shares | null {
  if (hasNoCalories(food)) return null;
  const protein = safe(food.protein) * 4;
  const carbs = safe(food.carbs) * 4;
  const fat = safe(food.fat) * 9;
  const total = protein + carbs + fat;
  if (total === 0) return null;
  return { protein: protein / total, carbs: carbs / total, fat: fat / total };
}

export const largestMacro = (shares: Shares): MacroKey =>
  macroKeys.reduce((best, key) => (shares[key] > shares[best] ? key : best));

// The colour family of a food: a macro giving at least half the calories, else "balanced".
export function dominantTone(food: Nutrition): Tone {
  const shares = macroSplit(food);
  if (!shares) return "none";
  const largest = largestMacro(shares);
  return shares[largest] >= 0.5 ? largest : "balanced";
}

const tagLabels: Record<Exclude<Tone, "none">, string> = {
  protein: "High protein",
  carbs: "High carb",
  fat: "Rich in fat",
  balanced: "Balanced",
};

// The pill on a card. A food with calories but no macros (such as spirits) gets none.
export function foodTag(food: Nutrition): { tone: Tone; label: string } | null {
  if (hasNoCalories(food)) return { tone: "none", label: "No calories" };
  const tone = dominantTone(food);
  return tone === "none" ? null : { tone, label: tagLabels[tone] };
}

export function macroLabel(shares: Shares): string {
  const percent = (key: MacroKey) => Math.round(shares[key] * 100);
  return `Protein ${percent("protein")}%, carbs ${percent("carbs")}%, fat ${percent("fat")}%`;
}

// "Sugar-Free" or "Butter-Flavored" describes what a food isn't, or only tastes like.
const patterns = imageRules.map(
  ([picture, words]) =>
    [picture, new RegExp(`\\b(${words})(s|es)?\\b(?!-(free|flavou?red))`, "i")] as const,
);

// The picture for a food name, or null for the generic bowl. The part before the first comma is
// tried first, without any "with …" or "in …", so "Tuna, Canned in Water" is a fish.
export function pictureFor(name: string): string | null {
  const title = name.split(",")[0];
  const core = title.replace(/\s(with|in)\s.*$/i, "");
  for (const text of [core, title, name]) {
    const match = patterns.find(([, pattern]) => pattern.test(text));
    if (match) return match[0];
  }
  return null;
}

const proper = new Map(keepCapitalised.map((word) => [word.toLowerCase(), word]));

function lowerWord(word: string): string {
  if (proper.has(word.toLowerCase())) return proper.get(word.toLowerCase())!;
  if (word.includes("-") && !/^[A-Z]-/.test(word)) return word.split("-").map(lowerWord).join("-");
  const letters = word.replace(/[^A-Za-z]/g, "");
  const acronym = letters.length > 1 && letters === letters.toUpperCase();
  const innerCapital = /[a-z&][A-Z]|^[A-Z]-|^[A-Z]&/.test(word);
  return acronym || innerCapital ? word : word.toLowerCase();
}

function sentenceCase(text: string): string {
  if (brands.some((brand) => text.includes(brand))) return text;
  const lowered = text.split(" ").map(lowerWord).join(" ");
  return lowered.charAt(0).toUpperCase() + lowered.slice(1);
}

// "Chicken Breast, Boneless Skinless, Cooked" → "Chicken breast" + "Boneless, skinless, cooked".
export function displayName(name: string): { title: string; subtitle: string } {
  const comma = name.indexOf(",");
  const title = (comma < 0 ? name : name.slice(0, comma)).trim();
  const rest = comma < 0 ? "" : name.slice(comma + 1).trim();
  const listed = rest.replace(/\b(boneless|skinless) (?=(boneless|skinless)\b)/gi, "$1, ");
  return { title: sentenceCase(title), subtitle: listed ? sentenceCase(listed) : "" };
}

export type Preparation = "cooked" | "uncooked";

const cookedWords =
  /\b(cooked|boiled|roasted|grilled|fried|baked|steamed|braised|broiled|poached|scrambled|smoked|canned|sauteed|microwaved)\b/i;

// "uncooked" covers raw, dry, frozen and names that don't say.
export const preparation = (name: string): Preparation =>
  !/\b(raw|uncooked)\b/i.test(name) && cookedWords.test(name) ? "cooked" : "uncooked";

export type FoodGroup<T extends Food = Food> = { key: string; foods: T[] }; // never empty

export const groupKey = (food: Food) =>
  `${food.name.split(",")[0].trim().toLowerCase()}|${preparation(food.name)}`;

export const caloriesTooFarApart = (list: Food[]) => {
  const values = list.map((food) => food.kcal);
  return Math.max(...values) > 2 * Math.min(...values);
};

// Variants of one food in the same state of preparation share a group, unless their calories
// differ by more than 2×. Order follows the first food of each group.
export function groupFoods(list: Food[]): FoodGroup[] {
  const byKey = new Map<string, Food[]>();
  for (const food of list) {
    const key = groupKey(food);
    const members = byKey.get(key);
    if (members) members.push(food);
    else byKey.set(key, [food]);
  }
  const apart = new Set(
    [...byKey].filter(([, members]) => caloriesTooFarApart(members)).map(([key]) => key),
  );
  const done = new Set<string>();
  const groups: FoodGroup[] = [];
  for (const food of list) {
    const key = groupKey(food);
    if (apart.has(key)) groups.push({ key: food.id, foods: [food] });
    else if (!done.has(key)) {
      done.add(key);
      groups.push({ key, foods: byKey.get(key)! });
    }
  }
  return groups;
}

// "Cooked · 4 more varieties", describing the first food, whose numbers the card shows.
export function groupSubtitle({ foods }: FoodGroup): string {
  const first = foods[0];
  const { subtitle } = displayName(first.name);
  if (foods.length === 1) return subtitle;
  const more = foods.length - 1;
  const described = subtitle || (preparation(first.name) === "cooked" ? "Cooked" : "Plain");
  return `${described} · ${more} more ${more === 1 ? "variety" : "varieties"}`;
}
