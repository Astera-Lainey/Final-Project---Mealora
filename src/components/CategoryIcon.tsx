import type { FoodCategory } from "../types";

// Record<FoodCategory, string> makes TypeScript report an error if a category has no icon.
const categoryIcons: Record<FoodCategory, string> = {
  Fruits: "fruits.png",
  Vegetables: "vegetables.png",
  Dairy: "dairy-products.png",
  Proteins: "protein.png",
  Carbs: "carb.png",
  Fats: "fat.png",
};

export function CategoryIcon({ category, size = 40 }: { category: FoodCategory; size?: number }) {
  return (
    <img
      src={`/assets/categories/${categoryIcons[category]}`}
      alt={category}
      width={size}
      height={size}
    />
  );
}

// For meals the user creates, which can mix several categories.
export function MealIcon({ size = 40 }: { size?: number }) {
  return <img src="/assets/categories/meal.png" alt="Meal" width={size} height={size} />;
}
