export type MealType = "아침" | "점심" | "저녁" | "간식";
export type WeightCondition = "공복" | "식후" | "운동후" | "취침전" | "기타";
export type WorkoutCategory = "웨이트" | "유산소" | "혼합" | "기타";
export type BodyPart = "가슴" | "등" | "하체" | "어깨" | "팔" | "코어" | "유산소";
export type IntakeStatus = "예정" | "완료" | "취소";
export type ProgramKind = "운동" | "식단" | "통합";
export type SupplementTiming = "아침식후" | "점심식후" | "저녁식후" | "취침전" | "공복";

export const MEAL_TYPES: MealType[] = ["아침", "점심", "저녁", "간식"];
export const PROGRAM_KINDS: ProgramKind[] = ["통합", "운동", "식단"];

/** 요일: 1=월 … 7=일 (JS getDay 0=일 → 7) */
export const WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: "월" },
  { value: 2, label: "화" },
  { value: 3, label: "수" },
  { value: 4, label: "목" },
  { value: 5, label: "금" },
  { value: 6, label: "토" },
  { value: 7, label: "일" },
];
export const WEIGHT_CONDITIONS: WeightCondition[] = ["공복", "식후", "운동후", "취침전", "기타"];
export const WORKOUT_CATEGORIES: WorkoutCategory[] = ["웨이트", "유산소", "혼합", "기타"];
export const BODY_PARTS: BodyPart[] = ["가슴", "등", "하체", "어깨", "팔", "코어", "유산소"];
export const INTAKE_STATUSES: IntakeStatus[] = ["예정", "완료", "취소"];
export const SUPPLEMENT_TIMINGS: SupplementTiming[] = [
  "아침식후",
  "점심식후",
  "저녁식후",
  "취침전",
  "공복",
];

export type MealLog = {
  id: string;
  user_id: string;
  date: string;
  time: string | null;
  meal_type: MealType;
  food_name: string;
  amount_desc: string | null;
  calories_kcal: number | null;
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  fiber_g: number | null;
  memo: string | null;
  created_at: string;
};

export type WeightLog = {
  id: string;
  user_id: string;
  date: string;
  time: string | null;
  weight_kg: number;
  is_measured: boolean;
  condition: WeightCondition;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  memo: string | null;
  created_at: string;
};

export type WorkoutSession = {
  session_id: string;
  user_id: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  duration_min: number | null;
  category: WorkoutCategory;
  title: string;
  rpe: number | null;
  estimated_kcal: number | null;
  memo: string | null;
  created_at: string;
};

export type WorkoutSet = {
  id: string;
  user_id: string;
  session_id: string;
  exercise_order: number;
  exercise_name: string;
  body_part: BodyPart | null;
  set_number: number | null;
  weight_kg: number | null;
  reps: number | null;
  duration_sec: number | null;
  distance_km: number | null;
  memo: string | null;
};

export type ConditionLog = {
  id: string;
  user_id: string;
  date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  energy_level: number | null;
  fatigue_level: number | null;
  soreness: string | null;
  digestion_bowel: string | null;
  memo: string | null;
  created_at: string;
};

export type IntakePlan = {
  id: string;
  user_id: string;
  target_date: string;
  meal_type: MealType;
  food_name: string;
  calories_kcal: number | null;
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  status: IntakeStatus;
  memo: string | null;
  created_at: string;
};

export type Supplement = {
  id: string;
  user_id: string;
  name: string;
  dosage: string | null;
  timing: SupplementTiming | null;
  frequency: string | null;
  is_active: boolean;
  purpose: string | null;
  memo: string | null;
};

export type SupplementLog = {
  id: string;
  user_id: string;
  supplement_id: string;
  date: string;
  taken_at: string;
};

export type WaterLog = {
  id: string;
  user_id: string;
  date: string;
  time: string | null;
  amount_ml: number;
  memo: string | null;
  created_at: string;
};

export type HealthPolicy = {
  id: string;
  user_id: string;
  category: string;
  rule_name: string;
  rule_description: string;
  is_active: boolean;
};

export type ProfileRow = {
  user_id: string;
  key: string;
  value: string | null;
  unit: string | null;
  updated_at: string | null;
  note: string | null;
};

export type TargetRow = {
  user_id: string;
  key: string;
  target_value: number | null;
  unit: string | null;
  min_value: number | null;
  max_value: number | null;
  updated_at: string | null;
  note: string | null;
};

export type Program = {
  id: string;
  user_id: string;
  name: string;
  kind: ProgramKind;
  goal_type: string | null;
  start_date: string;
  end_date: string | null;
  weeks: number | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
};

export type ProgramWorkout = {
  id: string;
  user_id: string;
  program_id: string;
  weekday: number;
  title: string;
  category: WorkoutCategory;
  duration_min: number | null;
  note: string | null;
  created_at: string;
};

export type ProgramExercise = {
  id: string;
  user_id: string;
  program_id: string;
  weekday: number;
  exercise_order: number;
  exercise_name: string;
  body_part: BodyPart | null;
  target_sets: number | null;
  target_reps: number | null;
  target_weight_kg: number | null;
  target_duration_min: number | null;
  memo: string | null;
  created_at: string;
};

export type ProgramMealRule = {
  id: string;
  user_id: string;
  program_id: string;
  meal_type: MealType;
  food_name: string;
  calories_kcal: number | null;
  carbs_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  memo: string | null;
  created_at: string;
};

export type MacroTotals = {
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  sugar: number;
  sodium: number;
  fiber: number;
};
