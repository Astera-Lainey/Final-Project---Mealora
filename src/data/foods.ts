// The food list comes from the OpenNutrition dataset (https://www.opennutrition.app).
// foods.json is generated: don't edit it by hand. To rebuild it, run: npm run build:foods
import type { Food } from "../types";
import data from "./foods.json";

export const foods = data as Food[];
