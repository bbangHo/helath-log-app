import { round1 } from "@/lib/utils";

export type SuggestedTargets = {
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  water: number;
};

/**
 * 온보딩용 기본 영양 목표 제안.
 * Mifflin-St Jeor BMR × 활동계수 - 감량 적자(400kcal) 기준의 단순 제안값이며,
 * 저장 전에 사용자가 그대로 고치거나 목표를 직접 입력할 수 있다.
 */
export function suggestTargets(input: {
  gender: string;
  heightCm: number;
  weightKg: number;
  age: number;
  activityLevel?: string;
}): SuggestedTargets {
  const { gender, heightCm, weightKg, age } = input;
  const isMale = gender !== "여성";

  const bmr = isMale
    ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
    : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;

  const activityFactor =
    input.activityLevel === "거의 없음"
      ? 1.2
      : input.activityLevel === "높음"
        ? 1.55
        : input.activityLevel === "매우 높음"
          ? 1.725
          : input.activityLevel === "보통"
            ? 1.5
            : 1.375;

  const tdee = bmr * activityFactor;
  const calories = Math.round((tdee - 400) / 10) * 10;

  const protein = Math.round(weightKg * 1.6);
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.round((calories - protein * 4 - fat * 9) / 4);
  const water = Math.round((weightKg * 30) / 100) * 100;

  return {
    calories,
    carbs: Math.max(carbs, 0),
    protein,
    fat,
    water: Math.max(water, 1500),
  };
}

export function ageFromBirthDate(birthDate: string | null): number {
  if (!birthDate) return 30;
  const birth = new Date(`${birthDate}T00:00:00+09:00`);
  if (Number.isNaN(birth.getTime())) return 30;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return Math.max(age, 10);
}

export function energySplit(calories: number) {
  return {
    carbsPct: round1(((calories * 0.43) / 4 / calories) * 100),
    proteinPct: round1(((calories * 0.26) / 9 / calories) * 100),
    fatPct: round1(((calories * 0.31) / 9 / calories) * 100),
  };
}
