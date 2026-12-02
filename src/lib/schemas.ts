import { z } from "zod";
import {
  BODY_PARTS,
  INTAKE_STATUSES,
  MEAL_TYPES,
  PROGRAM_KINDS,
  SUPPLEMENT_TIMINGS,
  WEIGHT_CONDITIONS,
  WORKOUT_CATEGORIES,
  type BodyPart,
  type IntakeStatus,
  type MealType,
  type ProgramKind,
  type SupplementTiming,
  type WeightCondition,
  type WorkoutCategory,
} from "@/lib/types";

/**
 * 서버 액션(그리고 같은 검증을 쓰는 곳)의 입력 스키마.
 *
 * 폼에서 온 값은 `@/lib/form` 이 1차로 문자열/숫자/null 로 정리하고, 이 스키마가 저장 직전에
 * 범위·형식을 다시 확인한다. 화면의 HTML 검증(min/max/required)은 우회될 수 있으므로
 * (개발자 도구, 직접 POST, 오래된 폼) 실제 저장 경계에서는 여기서 막는다.
 */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}:\d{2}$/;

export type ParseResult<T> = { ok: true; data: T } | { ok: false; message: string };

/**
 * 스키마 검증 결과를 판별 가능한 값으로 돌려준다.
 * 리다이렉트로 흐름을 끝내지 않는 곳(온보딩처럼 화면 안에서 오류를 보여 주는 폼)에서 쓴다.
 */
const FALLBACK_MESSAGE = "입력값을 확인해 주세요.";

/** zod 기본 문구(영문)는 사용자에게 보이지 않게 한국어 안내로 바꾼다. */
function messageOf(error: z.ZodError): string {
  const raw = error.issues[0]?.message?.trim() ?? "";
  if (!raw) return FALLBACK_MESSAGE;
  if (/^(Invalid|Expected|Too small|Too big|Unrecognized|Number must)/i.test(raw)) return FALLBACK_MESSAGE;
  return raw;
}

export function parsePayload<T>(schema: z.ZodType<T>, payload: unknown): ParseResult<T> {
  const result = schema.safeParse(payload);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, message: messageOf(result.error) };
}

export const isoDate = z.string().regex(DATE_PATTERN, "날짜 형식이 올바르지 않습니다.");
export const clockTime = z.string().regex(TIME_PATTERN, "시간 형식이 올바르지 않습니다.");
export const recordId = z
  .string()
  .min(1, "대상을 찾을 수 없습니다.")
  .max(80, "대상 ID가 너무 깁니다.")
  .regex(/^[A-Za-z0-9가-힣:_\-.]+$/, "대상 ID 형식이 올바르지 않습니다.");

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}: ${max}자까지 입력할 수 있습니다.`);

const requiredText = (max: number, label: string) =>
  text(max, label).min(1, `${label}을 입력해 주세요.`);

const optionalText = (max: number, label: string) => text(max, label).nullable();

/** 영양소·중량 같은 수치. 음수와 터무니없는 큰 값은 받지 않는다. */
const measure = (max: number, label: string) =>
  z
    .number()
    .min(0, `${label} 값은 0 이상이어야 합니다.`)
    .max(max, `${label} 값이 너무 큽니다.`)
    .nullable();

const score = (max: number, label: string) =>
  z
    .number()
    .int("정수로 입력해 주세요.")
    .min(1, `${label} 값은 1 이상입니다.`)
    .max(max, `${label} 값은 ${max} 이하입니다.`)
    .nullable();

const enumOf = <T extends string>(values: readonly T[], fallbackMessage: string) =>
  z
    .string()
    .refine((value): value is T => (values as readonly string[]).includes(value), fallbackMessage);

export const mealLogInput = z.object({
  date: isoDate,
  time: clockTime.nullable(),
  meal_type: enumOf<MealType>(MEAL_TYPES, "식사 구분이 올바르지 않습니다."),
  food_name: requiredText(120, "음식 이름"),
  amount_desc: optionalText(120, "양/설명"),
  calories_kcal: measure(20000, "칼로리"),
  carbs_g: measure(5000, "탄수화물"),
  protein_g: measure(5000, "단백질"),
  fat_g: measure(5000, "지방"),
  sugar_g: measure(5000, "당류"),
  sodium_mg: measure(1_000_000, "나트륨"),
  fiber_g: measure(5000, "식이섬유"),
  memo: optionalText(500, "메모"),
});

export const intakePlanInput = z.object({
  target_date: isoDate,
  meal_type: enumOf<MealType>(MEAL_TYPES, "식사 구분이 올바르지 않습니다."),
  food_name: requiredText(120, "음식 이름"),
  calories_kcal: measure(20000, "칼로리"),
  carbs_g: measure(5000, "탄수화물"),
  protein_g: measure(5000, "단백질"),
  fat_g: measure(5000, "지방"),
  status: enumOf<IntakeStatus>(INTAKE_STATUSES, "상태가 올바르지 않습니다."),
  memo: optionalText(500, "메모"),
});

export const intakeStatusInput = z.object({
  id: recordId,
  status: enumOf<IntakeStatus>(INTAKE_STATUSES, "상태가 올바르지 않습니다."),
});

export const waterLogInput = z.object({
  date: isoDate,
  time: clockTime.nullable(),
  amount_ml: z
    .number()
    .int("수분량은 정수(ml)로 입력해 주세요.")
    .min(1, "수분량은 1ml 이상이어야 합니다.")
    .max(10000, "수분량은 한 번에 10,000ml까지 기록할 수 있습니다."),
  memo: optionalText(500, "메모"),
});

export const supplementTakenInput = z.object({
  supplement_id: recordId,
  date: isoDate,
});

export const weightLogInput = z.object({
  date: isoDate,
  time: clockTime.nullable(),
  weight_kg: z
    .number()
    .gt(0, "체중(kg)을 올바르게 입력해 주세요.")
    .lt(500, "체중(kg)을 올바르게 입력해 주세요."),
  is_measured: z.boolean(),
  condition: enumOf<WeightCondition>(WEIGHT_CONDITIONS, "측정 조건이 올바르지 않습니다."),
  body_fat_pct: z.number().min(0, "체지방률은 0% 이상입니다.").max(100, "체지방률은 100% 이하입니다.").nullable(),
  muscle_mass_kg: measure(300, "골격근량"),
  memo: optionalText(500, "메모"),
});

export const conditionLogInput = z.object({
  date: isoDate,
  sleep_hours: z.number().min(0, "수면 시간은 0시간 이상입니다.").max(24, "수면 시간은 24시간 이하입니다.").nullable(),
  sleep_quality: score(5, "수면 질"),
  energy_level: score(5, "에너지"),
  fatigue_level: score(5, "피로도"),
  soreness: optionalText(120, "근육통/통증 부위"),
  digestion_bowel: optionalText(120, "소화·배변"),
  memo: optionalText(500, "메모"),
});

export const workoutSessionInput = z.object({
  date: isoDate,
  start_time: clockTime.nullable(),
  end_time: clockTime.nullable(),
  duration_min: z.number().int("정수로 입력해 주세요.").min(0, "소요 시간은 0분 이상입니다.").max(1440, "소요 시간이 너무 깁니다.").nullable(),
  category: enumOf<WorkoutCategory>(WORKOUT_CATEGORIES, "운동 분류가 올바르지 않습니다."),
  title: requiredText(120, "운동 이름"),
  rpe: z.number().int("정수로 입력해 주세요.").min(1, "RPE는 1 이상입니다.").max(10, "RPE는 10 이하입니다.").nullable(),
  estimated_kcal: measure(20000, "소모 칼로리"),
  memo: optionalText(500, "메모"),
});

export const workoutSetInput = z.object({
  session_id: recordId,
  exercise_name: requiredText(120, "종목 이름"),
  body_part: enumOf<BodyPart>(BODY_PARTS, "부위가 올바르지 않습니다.").nullable(),
  set_number: z.number().int("정수로 입력해 주세요.").min(0, "세트 번호는 0 이상입니다.").max(100, "세트 번호가 너무 큽니다.").nullable(),
  weight_kg: measure(1000, "무게"),
  reps: z.number().int("정수로 입력해 주세요.").min(0, "횟수는 0 이상입니다.").max(1000, "횟수가 너무 큽니다.").nullable(),
  duration_sec: z.number().int("정수로 입력해 주세요.").min(0, "시간은 0초 이상입니다.").max(86_400, "시간이 너무 깁니다.").nullable(),
  distance_km: measure(1000, "거리"),
  memo: optionalText(500, "메모"),
});

const profileNumber = (max: number, label: string) =>
  z
    .number()
    .gt(0, `${label} 값은 0보다 커야 합니다.`)
    .max(max, `${label} 값이 너무 큽니다.`)
    .nullable();

export const profileInput = z.object({
  gender: z.enum(["남성", "여성", "기타"]).nullable(),
  birth_date: isoDate.nullable(),
  timezone: optionalText(64, "시간대"),
  height_cm: profileNumber(300, "키"),
  current_weight_kg: profileNumber(500, "현재 체중"),
  target_weight_kg: profileNumber(500, "목표 체중"),
  goal_type: optionalText(40, "목표 유형"),
  activity_level: optionalText(40, "활동 수준"),
});

export const targetInput = z.object({
  calories_kcal: z.number().int("정수로 입력해 주세요.").min(0, "칼로리는 0 이상입니다.").max(20000, "칼로리 목표가 너무 큽니다.").nullable(),
  carbs_g: z.number().min(0, "탄수화물은 0 이상입니다.").max(5000, "탄수화물 목표가 너무 큽니다.").nullable(),
  protein_g: z.number().min(0, "단백질은 0 이상입니다.").max(5000, "단백질 목표가 너무 큽니다.").nullable(),
  fat_g: z.number().min(0, "지방은 0 이상입니다.").max(5000, "지방 목표가 너무 큽니다.").nullable(),
  water_ml: z.number().int("정수로 입력해 주세요.").min(0, "수분 목표는 0 이상입니다.").max(20000, "수분 목표가 너무 큽니다.").nullable(),
});

export const supplementInput = z.object({
  name: requiredText(80, "영양제 이름"),
  dosage: optionalText(80, "용량"),
  timing: enumOf<SupplementTiming>(SUPPLEMENT_TIMINGS, "복용 시점이 올바르지 않습니다.").nullable(),
  frequency: optionalText(80, "주기"),
  purpose: optionalText(200, "목적"),
  memo: optionalText(500, "메모"),
});

export const programInput = z.object({
  name: requiredText(120, "프로그램 이름"),
  kind: enumOf<ProgramKind>(PROGRAM_KINDS, "프로그램 종류가 올바르지 않습니다."),
  goal_type: optionalText(40, "목표 유형"),
  start_date: isoDate,
  end_date: isoDate.nullable(),
  weeks: z.number().int("정수로 입력해 주세요.").min(1, "기간(주)은 1주 이상입니다.").max(520, "기간(주)이 너무 깁니다.").nullable(),
  description: optionalText(1000, "설명"),
});

export const programWeekdayInput = z.object({
  program_id: recordId,
  weekday: z.number().int("정수로 입력해 주세요.").min(1, "요일을 선택해 주세요.").max(7, "요일이 올바르지 않습니다."),
});

export const workoutDayInput = z.object({
  program_id: recordId,
  weekday: z.number().int("정수로 입력해 주세요.").min(1, "요일이 올바르지 않습니다.").max(7, "요일이 올바르지 않습니다."),
  title: requiredText(120, "운동 이름"),
  category: enumOf<WorkoutCategory>(WORKOUT_CATEGORIES, "운동 분류가 올바르지 않습니다."),
  duration_min: z.number().int("정수로 입력해 주세요.").min(0, "예상 시간은 0분 이상입니다.").max(1440, "예상 시간이 너무 깁니다.").nullable(),
  note: optionalText(500, "메모"),
});

export const programExerciseInput = z.object({
  program_id: recordId,
  weekday: z.number().int("정수로 입력해 주세요.").min(1).max(7),
  exercise_name: requiredText(120, "종목 이름"),
  body_part: enumOf<BodyPart>(BODY_PARTS, "부위가 올바르지 않습니다.").nullable(),
  target_sets: z.number().int("정수로 입력해 주세요.").min(0, "세트 수는 0 이상입니다.").max(100, "세트 수가 너무 큽니다.").nullable(),
  target_reps: z.number().int("정수로 입력해 주세요.").min(0, "횟수는 0 이상입니다.").max(1000, "횟수가 너무 큽니다.").nullable(),
  target_weight_kg: measure(1000, "목표 무게"),
  target_duration_min: z.number().int("정수로 입력해 주세요.").min(0, "시간은 0분 이상입니다.").max(1440, "시간이 너무 깁니다.").nullable(),
  memo: optionalText(500, "메모"),
});

export const mealRuleInput = z.object({
  program_id: recordId,
  meal_type: enumOf<MealType>(MEAL_TYPES, "끼니 구분이 올바르지 않습니다."),
  food_name: requiredText(120, "식단 내용"),
  calories_kcal: measure(20000, "칼로리"),
  carbs_g: measure(5000, "탄수화물"),
  protein_g: measure(5000, "단백질"),
  fat_g: measure(5000, "지방"),
  memo: optionalText(500, "메모"),
});
