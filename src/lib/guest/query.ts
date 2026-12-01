import { readGuest, guestRows, type GuestState } from "@/lib/guest/store";
import type {
  ConditionLog,
  HealthPolicy,
  IntakePlan,
  MealLog,
  Supplement,
  SupplementLog,
  WaterLog,
  WeightLog,
  WorkoutSession,
  WorkoutSet,
  Program,
  ProgramWorkout,
  ProgramExercise,
  ProgramMealRule,
} from "@/lib/types";
import type { ProfileMap } from "@/lib/queries";
import { num } from "@/lib/utils";

/** 서버(Supabase) 쪽 loadProfile 과 같은 모양의 프로필/목표 맵 */
export type GuestProfile = {
  profile: ProfileMap;
  targets: Record<
    string,
    { value: number | null; unit: string | null; min: number | null; max: number | null; note: string | null }
  >;
  hasProfile: boolean;
};

export function guestProfile(state: GuestState = readGuest()): GuestProfile {
  const profileRows = guestRows<{ key: string; value: string | null }>(state, "health_profile");
  const targetRows = guestRows<{
    key: string;
    target_value: number | string | null;
    unit: string | null;
    min_value: number | string | null;
    max_value: number | string | null;
    note: string | null;
  }>(state, "nutrition_target");

  const profile: ProfileMap = {};
  for (const row of profileRows) profile[row.key] = row.value;

  const targets: GuestProfile["targets"] = {};
  for (const row of targetRows) {
    targets[row.key] = {
      value: num(row.target_value),
      unit: row.unit,
      min: num(row.min_value),
      max: num(row.max_value),
      note: row.note,
    };
  }
  return { profile, targets, hasProfile: profileRows.length > 0 };
}

function byDateDesc(a: { date: string }, b: { date: string }): number {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
}

function byTimeDesc(a: { time?: string | null }, b: { time?: string | null }): number {
  const at = a.time ?? "";
  const bt = b.time ?? "";
  return at < bt ? 1 : at > bt ? -1 : 0;
}

function byTimeAscNullsFirst(a: { time?: string | null }, b: { time?: string | null }): number {
  const at = a.time ?? "";
  const bt = b.time ?? "";
  return at < bt ? -1 : at > bt ? 1 : 0;
}

export function guestMealsByDate(date: string, state: GuestState = readGuest()): MealLog[] {
  return guestRows<MealLog>(state, "meal_log")
    .filter((m) => m.date === date)
    .sort(byTimeAscNullsFirst);
}

export function guestMealsInRange(start: string, end: string, state: GuestState = readGuest()): MealLog[] {
  return guestRows<MealLog>(state, "meal_log")
    .filter((m) => m.date >= start && m.date <= end)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : byTimeAscNullsFirst(a, b)));
}

export function guestWaterByDate(date: string, state: GuestState = readGuest()): WaterLog[] {
  return guestRows<WaterLog>(state, "water_log").filter((w) => w.date === date);
}

export function guestActiveSupplements(state: GuestState = readGuest()): Supplement[] {
  return guestRows<Supplement>(state, "supplement")
    .filter((s) => s.is_active)
    .sort((a, b) => String(a.timing ?? "").localeCompare(String(b.timing ?? "")));
}

export function guestAllSupplements(state: GuestState = readGuest()): Supplement[] {
  return guestRows<Supplement & { created_at?: string }>(state, "supplement").sort((a, b) =>
    String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")),
  );
}

export function guestSupplementLogsByDate(date: string, state: GuestState = readGuest()): SupplementLog[] {
  return guestRows<SupplementLog>(state, "supplement_log").filter((l) => l.date === date);
}

/** 최근 실측 체중(최신순) */
export function guestMeasuredWeights(limit = 90, state: GuestState = readGuest()): WeightLog[] {
  return guestRows<WeightLog>(state, "weight_log")
    .filter((w) => w.is_measured)
    .sort((a, b) => byDateDesc(a, b) || byTimeDesc(a, b))
    .slice(0, limit);
}

export function guestWeightsDesc(limit = 40, state: GuestState = readGuest()): WeightLog[] {
  return guestRows<WeightLog>(state, "weight_log")
    .sort((a, b) => byDateDesc(a, b) || byTimeDesc(a, b))
    .slice(0, limit);
}

export function guestWeightsInRange(start: string, end: string, state: GuestState = readGuest()): WeightLog[] {
  return guestRows<WeightLog>(state, "weight_log")
    .filter((w) => w.date >= start && w.date <= end)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : byTimeAscNullsFirst(a, b)));
}

export function guestConditionsDesc(limit = 14, state: GuestState = readGuest()): ConditionLog[] {
  return guestRows<ConditionLog>(state, "condition_log")
    .sort((a, b) => byDateDesc(a, b))
    .slice(0, limit);
}

export function guestConditionsInRange(start: string, end: string, state: GuestState = readGuest()): ConditionLog[] {
  return guestRows<ConditionLog>(state, "condition_log")
    .filter((c) => c.date >= start && c.date <= end)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function guestConditionByDate(date: string, state: GuestState = readGuest()): ConditionLog | null {
  return (
    guestRows<ConditionLog>(state, "condition_log").find((c) => c.date === date) ?? null
  );
}

export function guestWorkoutsDesc(limit = 40, state: GuestState = readGuest()): WorkoutSession[] {
  return guestRows<WorkoutSession>(state, "workout_session")
    .sort((a, b) => byDateDesc(a, b) || byTimeDesc({ time: a.start_time }, { time: b.start_time }))
    .slice(0, limit);
}

export function guestWorkoutsInRange(start: string, end: string, state: GuestState = readGuest()): WorkoutSession[] {
  return guestRows<WorkoutSession>(state, "workout_session")
    .filter((w) => w.date >= start && w.date <= end)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function guestSessionsByDate(date: string, state: GuestState = readGuest()): WorkoutSession[] {
  return guestRows<WorkoutSession>(state, "workout_session").filter((w) => w.date === date);
}

export function guestSession(sessionId: string, state: GuestState = readGuest()): WorkoutSession | null {
  return guestRows<WorkoutSession>(state, "workout_session").find((w) => w.session_id === sessionId) ?? null;
}

export function guestSets(sessionIds: string[], state: GuestState = readGuest()): WorkoutSet[] {
  const wanted = new Set(sessionIds);
  return guestRows<WorkoutSet>(state, "workout_set").filter((s) => wanted.has(s.session_id));
}

export function guestSessionSets(sessionId: string, state: GuestState = readGuest()): WorkoutSet[] {
  return guestRows<WorkoutSet>(state, "workout_set")
    .filter((s) => s.session_id === sessionId)
    .sort(
      (a, b) =>
        Number(a.exercise_order ?? 0) - Number(b.exercise_order ?? 0) ||
        Number(a.set_number ?? 0) - Number(b.set_number ?? 0),
    );
}

export function guestPlansByDate(date: string, state: GuestState = readGuest()): IntakePlan[] {
  return guestRows<IntakePlan>(state, "intake_plan")
    .filter((p) => p.target_date === date)
    .sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
}

export function guestPolicies(state: GuestState = readGuest()): HealthPolicy[] {
  return guestRows<HealthPolicy>(state, "health_policy").sort((a, b) =>
    String(a.id).localeCompare(String(b.id)),
  );
}

export function guestPrograms(state: GuestState = readGuest()): Program[] {
  return guestRows<Program>(state, "program").sort(
    (a, b) =>
      Number(Boolean(b.is_active)) - Number(Boolean(a.is_active)) ||
      String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")),
  );
}

export function guestActiveProgram(state: GuestState = readGuest()): Program | null {
  return guestPrograms(state).find((p) => p.is_active) ?? null;
}

export function guestProgramWorkouts(programId: string, state: GuestState = readGuest()): ProgramWorkout[] {
  return guestRows<ProgramWorkout>(state, "program_workout")
    .filter((w) => w.program_id === programId)
    .sort((a, b) => Number(a.weekday) - Number(b.weekday));
}

export function guestProgramExercises(programId: string, state: GuestState = readGuest()): ProgramExercise[] {
  return guestRows<ProgramExercise>(state, "program_exercise")
    .filter((e) => e.program_id === programId)
    .sort(
      (a, b) =>
        Number(a.weekday) - Number(b.weekday) ||
        Number(a.exercise_order) - Number(b.exercise_order),
    );
}

export function guestProgramMealRules(programId: string, state: GuestState = readGuest()): ProgramMealRule[] {
  return guestRows<ProgramMealRule>(state, "program_meal_rule")
    .filter((r) => r.program_id === programId)
    .sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
}
