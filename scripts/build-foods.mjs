// Turns the OpenNutrition dataset into the food list used by the app.
// Run with: npm run build:foods
import { createReadStream, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const INPUT = new URL("../dataset/opennutrition_foods.tsv", import.meta.url);
const OUTPUT = new URL("../src/data/foods.json", import.meta.url);
const COLUMNS = 13;
const DEFAULT_SERVING = 100;

const words = (text) => new Set(text.split(" "));

const FRUIT = words(
  "apple apples apricot apricots avocado banana bananas berry berries blueberries strawberries " +
    "raspberries blackberries cranberries cherry cherries grape grapes grapefruit kiwi lemon " +
    "lemons lime limes mango mangoes melon watermelon cantaloupe orange oranges peach peaches " +
    "pear pears pineapple plum plums pomegranate raisins dates figs papaya guava nectarine " +
    "tangerine clementine lychee persimmon prunes fruit",
);
const VEG = words(
  "artichoke asparagus beet beets broccoli sprouts cabbage carrot carrots cauliflower celery " +
    "chard collards cucumber eggplant endive fennel garlic beans kale leek leeks lettuce " +
    "mushroom mushrooms okra onion onions parsnip parsnips peas pepper peppers potato potatoes " +
    "pumpkin radish radishes spinach squash tomato tomatoes turnip turnips zucchini arugula " +
    "choy vegetables greens rabe romanesco",
);
const DAIRY = words(
  "milk buttermilk cheese yogurt yoghurt cream butter kefir ricotta mozzarella cheddar " +
    "parmesan feta brie quark skyr ghee",
);
const NOT_DAIRY = [
  "non-dairy",
  "vegan",
  "soy",
  "oat",
  "almond",
  "cashew",
  "coconut",
  "rice",
  "pea",
  "hemp",
  "peanut",
  "nut",
  "pear",
  "apple",
  "bread and butter",
  "cream of",
  "cocoa",
];
// Whole words only, so that "oat" doesn't match "goat" and "pea" doesn't match "pear".
const notDairy = new RegExp(`\\b(${NOT_DAIRY.join("|")})\\b`);

function getCategory(name, protein, carbs, fat) {
  const full = name.toLowerCase();
  const lastWord = full
    .split(",")[0]
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}]/gu, ""))
    .filter(Boolean)
    .at(-1);

  if (FRUIT.has(lastWord)) return "Fruits";
  if (VEG.has(lastWord)) return "Vegetables";
  if (DAIRY.has(lastWord) && !notDairy.test(full)) return "Dairy";

  // Otherwise, the macro giving the most calories wins.
  const calories = [
    ["Proteins", protein * 4],
    ["Carbs", carbs * 4],
    ["Fats", fat * 9],
  ];
  return calories.reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

const round = (value) => Math.round(value * 10) / 10;

const foods = [];
const skipped = {};
const skip = (reason) => (skipped[reason] = (skipped[reason] ?? 0) + 1);

// Returns the food made from one row, or nothing if the row is skipped.
function toFood(values, header) {
  if (values.length !== COLUMNS) return void skip("wrong number of columns");
  const row = Object.fromEntries(header.map((column, i) => [column, values[i]]));
  if (row.type !== "everyday") return void skip('type is not "everyday"');
  if (/coloring|colouring|extract/i.test(row.name)) {
    return void skip("name contains coloring, colouring or extract");
  }

  let nutrition, serving;
  try {
    nutrition = JSON.parse(row.nutrition_100g);
    serving = JSON.parse(row.serving);
  } catch {
    return void skip("nutrition or serving is not valid JSON");
  }

  const { calories: kcal, protein, carbohydrates: carbs, total_fat: fat } = nutrition ?? {};
  if (![kcal, protein, carbs, fat].every(Number.isFinite)) {
    return void skip("kcal, protein, carbs or fat is not a number");
  }

  const quantity = serving?.metric?.quantity; // ml is treated as g
  return {
    id: row.id,
    name: row.name,
    category: getCategory(row.name, protein, carbs, fat),
    kcal: round(kcal),
    protein: round(protein),
    carbs: round(carbs),
    fat: round(fat),
    servingGrams: Number.isFinite(quantity) && quantity > 0 ? quantity : DEFAULT_SERVING,
  };
}

// The file is too big to load at once, so it is read one line at a time.
const lines = createInterface({ input: createReadStream(INPUT), crlfDelay: Infinity });
let header;
let read = 0;
for await (const line of lines) {
  if (!header) {
    header = line.split("\t");
    continue;
  }
  read++;
  const food = toFood(line.split("\t"), header);
  if (food) foods.push(food);
}

writeFileSync(OUTPUT, JSON.stringify(foods));

console.log(`Rows read:  ${read}`);
console.log(`Foods kept: ${foods.length}`);
console.log("\nFoods per category:");
for (const category of ["Fruits", "Vegetables", "Dairy", "Proteins", "Carbs", "Fats"]) {
  console.log(`  ${category}: ${foods.filter((food) => food.category === category).length}`);
}
console.log(`\nRows skipped: ${read - foods.length}`);
for (const [reason, count] of Object.entries(skipped)) console.log(`  ${reason}: ${count}`);
console.log(`\nWritten to ${fileURLToPath(OUTPUT)}`);
