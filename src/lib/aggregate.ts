import type { MealLog } from "@/lib/types";
import { num } from "@/lib/utils";

export type Totals = {
  calories: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  sugar: number | null;
  sodium: number | null;
  fiber: number | null;
  count: number;
};

function totalOf(meals: MealLog[], field: keyof MealLog): number | null {
  const values = meals
    .map((m) => num(m[field]))
    .filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0);
}

/**
 * 기록이 한 건이라도 있는 항목만 합계를 낸다.
 * 기록이 없는 항목은 0 이 아니라 null(미기록) 로 남긴다.
 */
export function summarizeMeals(meals: MealLog[]): Totals {
  return {
    calories: totalOf(meals, "calories_kcal"),
    carbs: totalOf(meals, "carbs_g"),
    protein: totalOf(meals, "protein_g"),
    fat: totalOf(meals, "fat_g"),
    sugar: totalOf(meals, "sugar_g"),
    sodium: totalOf(meals, "sodium_mg"),
    fiber: totalOf(meals, "fiber_g"),
    count: meals.length,
  };
}
