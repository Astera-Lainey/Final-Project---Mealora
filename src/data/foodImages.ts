// Which picture a food gets, chosen from words in its name. To add a food:
//   1. add the word to a rule below (plurals ending in "s" or "es" match too);
//   2. if the picture is new, add public/assets/food/<picture>.webp (104 × 104).
// Matching ignores case, only matches whole words, and the FIRST matching rule wins.
// Pictures are Microsoft Fluent Emoji (3D), MIT licence: see public/assets/food/LICENSE.

// Show one Explorer card for variants of the same food (see groupFoods in foodDisplay.ts).
export const GROUP_VARIANTS = true;

export type ImageRule = [picture: string, words: string];

// Phrases that would otherwise be caught by a more general word further down.
const exceptions: ImageRule[] = [
  ["peanuts", "peanut butter"],
  ["leafy-green", "butter lettuce"],
  ["red-apple", "apple butter"],
  ["spaghetti", "egg noodle"],
  ["dumpling", "egg roll|spring roll"],
  ["bread", "hamburger bun|hot dog bun"],
  ["shortcake", "cheesecake"],
  ["crab", "crab cake"],
  ["fish", "fish cake"],
  ["rice-cracker", "rice cake|rice cracker"],
  ["jar", "rice vinegar|wine vinegar|vinegar"],
  ["soft-ice-cream", "ice cream|gelato|sherbet|sorbet|frozen yogurt"],
  ["glass-of-milk", "buttermilk"],
  ["chocolate-bar", "milk chocolate"],
  ["pea-pod", "green bean|snap bean"],
  ["hot-beverage", "coffee bean"],
  ["candy", "jelly bean"],
  ["roasted-sweet-potato", "sweet potato|yam"],
  ["salt", "black pepper|white pepper|peppercorn"],
];

// The form a food takes says more than its ingredients: "Apple Pie" is a pie.
const dishes: ImageRule[] = [
  ["pizza", "pizza"],
  ["pie", "pie|quiche"],
  ["shortcake", "cake"],
  ["cupcake", "cupcake|muffin"],
  ["doughnut", "donut|doughnut"],
  ["pancakes", "pancake|crepe"],
  ["waffle", "waffle"],
  ["cookie", "cookie|cracker|biscotti"],
  ["pretzel", "pretzel"],
  ["popcorn", "popcorn"],
  ["pot-of-food", "soup|stew|chowder|broth|bisque|chili con carne"],
  ["sandwich", "sandwich|sandwiches"],
  ["hamburger", "burger|hamburger|cheeseburger"],
  ["burrito", "burrito"],
  ["taco", "taco"],
  ["dumpling", "dumpling|potsticker|wonton|gyoza|pierogi"],
  ["sushi", "sushi|sashimi"],
  ["flatbread", "tortilla|pita|naan|flatbread|chapati"],
  ["chocolate-bar", "bar"],
  ["jar", "sauce|dressing|gravy|dip|paste|jam|jelly|spread|preserves|mustard|ketchup|salsa"],
  ["honey-pot", "syrup"],
  ["beverage-box", "juice|nectar"],
  ["cup-with-straw", "soda|drink|smoothie|lemonade|milkshake|shake|cola"],
  ["wine-glass", "wine|champagne|prosecco"],
  ["beer-mug", "beer|ale|lager|stout"],
  ["custard", "pudding|custard|flan"],
  ["candy", "candy|candies|gummy|gummies|marshmallow|lollipop|caramel|toffee"],
];

// The starting list.
const basics: ImageRule[] = [
  ["poultry-leg", "chicken|turkey"],
  ["cut-of-meat", "beef|steak|mince"],
  ["fish", "salmon|tuna|cod|fish"],
  ["shrimp", "shrimp|prawn"],
  ["egg", "egg"],
  ["glass-of-milk", "milk"],
  ["cheese-wedge", "cheese|mozzarella|cheddar|parmesan|ricotta|feta|gouda|provolone"],
  ["bowl-with-spoon", "yogurt|yoghurt"],
  ["butter", "butter"],
  ["cooked-rice", "rice"],
  ["bowl-with-spoon", "oat|oatmeal|porridge"],
  ["bread", "bread|toast"],
  ["spaghetti", "pasta|spaghetti|noodle"],
  ["potato", "potato"],
  ["banana", "banana"],
  ["red-apple", "apple|applesauce"],
  ["tangerine", "orange|tangerine|mandarin|clementine"],
  ["blueberries", "blueberry|blueberries"],
  ["strawberry", "berry|berries|strawberry|strawberries|raspberry|raspberries"],
  ["strawberry", "blackberry|blackberries|cranberry|cranberries|mulberry|mulberries"],
  ["avocado", "avocado|guacamole"],
  ["tomato", "tomato"],
  ["carrot", "carrot"],
  ["broccoli", "broccoli"],
  ["leafy-green", "lettuce|spinach|salad"],
  ["beans", "bean|lentil|chickpea"],
  ["peanuts", "nut|almond|peanut|walnut|cashew|pistachio|pecan|hazelnut"],
  ["olive", "oil|olive oil"],
  // There is no tofu emoji, so tofu deliberately falls back to the generic bowl.
];

// The most common words in the names that the starting list didn't cover.
const more: ImageRule[] = [
  ["bacon", "bacon|pancetta"],
  ["hot-dog", "hot dog|sausage|bratwurst|salami|pepperoni"],
  ["cut-of-meat", "pork|meat|meatball|tenderloin|brisket|jerky"],
  ["meat-on-bone", "lamb|ham|veal|venison|bison|goat|mutton|rib|shoulder|chop"],
  ["poultry-leg", "duck|quail|poultry|goose|drumstick|wing"],
  ["fish", "mackerel|bass|trout|herring|sardine|anchovy|anchovies|halibut|tilapia|catfish"],
  ["fish", "snapper|pollock|haddock|flounder|sole|perch|mahi|swordfish|carp|grouper|fillet"],
  ["crab", "crab"],
  ["lobster", "lobster|crawfish"],
  ["squid", "squid|calamari|octopus"],
  ["oyster", "oyster|clam|mussel|scallop"],
  ["chocolate-bar", "chocolate|cocoa|cacao|fudge|brownie"],
  ["glass-of-milk", "cream|creamer|kefir"],
  ["bowl-with-spoon", "granola|cereal|muesli|cheerios|grits"],
  ["sheaf-of-rice", "flour|wheat|barley|quinoa|couscous|bulgur|farro|millet|rye|grain"],
  ["spaghetti", "penne|macaroni|ramen|lasagna|ravioli|fettuccine|linguine|rigatoni|fusilli"],
  ["spaghetti", "orzo|tortellini|vermicelli|rotini|farfalle|capellini|angel hair"],
  ["bagel", "bagel"],
  ["croissant", "croissant"],
  ["bread", "roll|bun|biscuit|baguette|brioche|focaccia|ciabatta|sourdough"],
  ["ear-of-corn", "corn|cornmeal"],
  ["hot-beverage", "coffee|espresso|latte|cappuccino|mocha"],
  ["teacup-without-handle", "tea"],
  ["lemon", "lemon|lime"],
  ["mango", "mango|mangoes"],
  ["peach", "peach|peaches|nectarine|apricot"],
  ["pineapple", "pineapple"],
  ["grapes", "grape|raisin|fruit"],
  ["cherries", "cherry|cherries"],
  ["watermelon", "watermelon"],
  ["melon", "melon|cantaloupe|honeydew"],
  ["kiwi-fruit", "kiwi"],
  ["pear", "pear"],
  ["coconut", "coconut"],
  ["garlic", "garlic"],
  ["onion", "onion|shallot|leek|scallion"],
  ["pea-pod", "pea|edamame"],
  ["hot-pepper", "chili|chile|jalapeno"],
  ["bell-pepper", "pepper"],
  ["brown-mushroom", "mushroom"],
  ["cucumber", "cucumber|zucchini|pickle|gherkin"],
  ["eggplant", "eggplant"],
  ["leafy-green", "greens|kale|cabbage|chard|arugula|collard|choy|vegetable"],
  ["olive", "olive"],
  ["honey-pot", "honey"],
  ["salt", "salt|seasoning"],
  ["droplet", "water"],
  ["baby-bottle", "formula"],
];

export const imageRules: ImageRule[] = [...exceptions, ...dishes, ...basics, ...more];

// A name containing one of these brands is shown exactly as written ("Honey Nut Cheerios").
export const brands = ["Cheerios", "Fudgesicles", "Oreo", "Nutella", "Splenda", "Enfamil"];

// Words that keep their capital letter when names are shown in sentence case.
// Words written fully in capitals (BBQ, IPA) or with a capital inside (McIntosh) are kept anyway.
export const keepCapitalised = (
  "American Anjou Asian Atkins Atlantic Bartlett Belgian Berkshire Boston Brazil Bulgarian " +
  "Cajun Calrose Ceylon Cheerios Chinese Chinook Concord Cornish Cuban Dijon Dover Dungeness " +
  "Earl Egyptian Enfamil English European French Fudgesicles Fuji Genoa German Granny Greek " +
  "Grey Hass Hawaiian Himalayan Honeycrisp Iberico Indian Irish Italian Japanese Jerusalem " +
  "Jewish Kansas Korean Lebanese Louis Manila Maytag Mediterranean Medjool Memphis Mexican " +
  "Meyer Monterey Moroccan Napa Nutella Okinawan Oreo Pacific Persian Philly Planter's Polish " +
  "Portuguese Provence Russian Saigon Salisbury Santa Seville Shanghai Smith Spanish Splenda " +
  "Swiss Texas Thai Tuscan Valencia Vienna Waldorf Worcestershire York Yukon O's"
).split(" ");
