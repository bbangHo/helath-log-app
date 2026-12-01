"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEFAULT_POLICIES } from "@/lib/settings-keys";

/**
 * 게스트(비회원)가 브라우저에 쌓은 기록을 로그인한 계정의 DB 로 옮긴다.
 *
 * - 기존 회원 데이터를 덮어쓰지 않는다: 프로필·영양 목표는 이미 있는 키를 건너뛴다.
 * - 기록 ID 는 `{접두어}-YYYYMMDD-NNN` 규칙으로 다시 채번해, 같은 날짜에 이미 기록이 있으면 다음 번호를 쓴다.
 * - 운동 세션 ↔ 세트, 영양제 ↔ 복용 기록, 프로그램 ↔ 요일/종목/식단 규칙의 연결도 새 ID 로 바꾼다.
 * - 실패하면 이번에 넣은 행을 되돌리고 오류를 돌려준다(브라우저 쪽 데이터는 지우지 않는다).
 */

type Row = Record<string, unknown>;

type GuestPayload = {
  tables?: Record<string, unknown>;
};

export type MigrationSummary = {
  profile: number;
  targets: number;
  policies: number;
  meals: number;
  plans: number;
  waters: number;
  weights: number;
  conditions: number;
  sessions: number;
  sets: number;
  supplements: number;
  supplementLogs: number;
  programs: number;
};

export type MigrationResult =
  | { ok: true; summary: MigrationSummary; total: number }
  | { ok: false; reason: "no-session" | "empty" | "error"; message?: string };

const DATA_TABLES = [
  "health_profile",
  "nutrition_target",
  "health_policy",
  "meal_log",
  "intake_plan",
  "water_log",
  "weight_log",
  "condition_log",
  "workout_session",
  "workout_set",
  "supplement",
  "supplement_log",
  "program",
  "program_workout",
  "program_exercise",
  "program_meal_rule",
] as const;

function rowsOf(payload: GuestPayload, table: string): Row[] {
  const raw = payload.tables?.[table];
  return Array.isArray(raw) ? (raw.filter((row) => row && typeof row === "object") as Row[]) : [];
}

function todayKST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function compact(date: string): string {
  return date.replace(/-/g, "");
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : value === null || value === undefined ? fallback : String(value);
}

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function bool(value: unknown): boolean {
  return value === true || value === "true" || value === "on" || value === 1;
}

function textOrNull(value: unknown): string | null {
  const s = str(value).trim();
  return s === "" ? null : s;
}

function dateOr(value: unknown, fallback: string): string {
  const s = str(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

function timeOrNull(value: unknown): string | null {
  const s = str(value);
  if (!/^\d{2}:\d{2}/.test(s)) return null;
  return s.length === 5 ? `${s}:00` : s.slice(0, 8);
}

const MEAL_TYPES = ["아침", "점심", "저녁", "간식"];
const WEIGHT_CONDITIONS = ["공복", "식후", "운동후", "취침전", "기타"];
const WORKOUT_CATEGORIES = ["웨이트", "유산소", "혼합", "기타"];
const BODY_PARTS = ["가슴", "등", "하체", "어깨", "팔", "코어", "유산소"];
const SUPPLEMENT_TIMINGS = ["아침식후", "점심식후", "저녁식후", "취침전", "공복"];
const INTAKE_STATUSES = ["예정", "완료", "취소"];
const PROGRAM_KINDS = ["통합", "운동", "식단"];

/** DB ENUM 에 없는 값이 들어가면 insert 가 실패하므로, 허용값만 통과시킨다. */
function pickOne(value: unknown, allowed: readonly string[], fallback: string): string {
  const s = str(value);
  return allowed.includes(s) ? s : fallback;
}

function pickOneOrNull(value: unknown, allowed: readonly string[]): string | null {
  const s = str(value);
  return allowed.includes(s) ? s : null;
}

function stampOrNull(value: unknown): string | null {
  const s = str(value);
  return s ? s : null;
}

/** 날짜별 다음 번호(기존 DB 의 같은 접두어 기록을 보고 이어서 채번) */
async function nextNumbers(
  supabase: SupabaseClient,
  userId: string,
  table: string,
  column: string,
  prefix: string,
): Promise<Map<string, number>> {
  const { data } = await supabase
    .from(table)
    .select(column)
    .eq("user_id", userId)
    .like(column, `${prefix}-%`);

  const next = new Map<string, number>();
  const pattern = new RegExp(`^${prefix}-(\\d{8})-(\\d+)$`);
  for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
    const value = str(row[column]);
    const match = pattern.exec(value);
    if (!match) continue;
    const date = match[1];
    const number = Number(match[2]);
    const current = next.get(date) ?? 1;
    if (Number.isFinite(number) && number >= current) next.set(date, number + 1);
    else if (!next.has(date)) next.set(date, 1);
  }
  return next;
}

function takeNumber(map: Map<string, number>, date: string): string {
  const value = map.get(date) ?? 1;
  map.set(date, value + 1);
  return String(value).padStart(3, "0");
}

async function insertChunked(
  supabase: SupabaseClient,
  table: string,
  rows: Row[],
): Promise<{ error: string | null }> {
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { error } = await supabase.from(table).insert(chunk);
    if (error) return { error: `${table}: ${error.message}` };
  }
  return { error: null };
}

export async function migrateGuestData(payload: GuestPayload): Promise<MigrationResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: "no-session" };

  const today = todayKST();

  // ---- 1. 게스트 행을 DB 모양으로 정리 --------------------------------------
  const supplementsIn = rowsOf(payload, "supplement");
  const sessionsIn = rowsOf(payload, "workout_session");
  const programsIn = rowsOf(payload, "program");
  const mealsIn = rowsOf(payload, "meal_log");
  const plansIn = rowsOf(payload, "intake_plan");
  const watersIn = rowsOf(payload, "water_log");
  const weightsIn = rowsOf(payload, "weight_log");
  const conditionsIn = rowsOf(payload, "condition_log");
  const setsIn = rowsOf(payload, "workout_set");
  const supplementLogsIn = rowsOf(payload, "supplement_log");
  const profileIn = rowsOf(payload, "health_profile");
  const targetsIn = rowsOf(payload, "nutrition_target");
  const policiesIn = rowsOf(payload, "health_policy");

  const totalRows =
    supplementsIn.length +
    sessionsIn.length +
    programsIn.length +
    mealsIn.length +
    plansIn.length +
    watersIn.length +
    weightsIn.length +
    conditionsIn.length +
    setsIn.length +
    supplementLogsIn.length +
    profileIn.length +
    targetsIn.length +
    policiesIn.length;

  if (totalRows === 0) return { ok: false, reason: "empty" };

  const summary: MigrationSummary = {
    profile: 0,
    targets: 0,
    policies: 0,
    meals: 0,
    plans: 0,
    waters: 0,
    weights: 0,
    conditions: 0,
    sessions: 0,
    sets: 0,
    supplements: 0,
    supplementLogs: 0,
    programs: 0,
  };

  const inserted: { table: string; column: string; ids: string[] }[] = [];
  const track = (table: string, column: string, ids: string[]) => {
    if (ids.length > 0) inserted.push({ table, column, ids });
  };

  async function rollback() {
    for (const entry of inserted.slice().reverse()) {
      await supabase.from(entry.table).delete().eq("user_id", user!.id).in(entry.column, entry.ids);
    }
  }

  try {
    // ---- 2. 프로필 · 영양 목표 (기존 값은 건드리지 않는다) -------------------
    if (profileIn.length > 0) {
      const { data: existing } = await supabase
        .from("health_profile")
        .select("key")
        .eq("user_id", user.id);
      const existingKeys = new Set(((existing ?? []) as { key: string }[]).map((row) => row.key));
      const rows = profileIn
        .filter((row) => !existingKeys.has(str(row.key)))
        .filter((row) => str(row.key) !== "")
        .map((row) => ({
          user_id: user.id,
          key: str(row.key),
          value: textOrNull(row.value),
          unit: textOrNull(row.unit),
          updated_at: new Date().toISOString(),
          note: textOrNull(row.note),
        }));
      if (rows.length > 0) {
        const { error } = await supabase.from("health_profile").upsert(rows, { onConflict: "user_id,key" });
        if (error) throw new Error(`프로필: ${error.message}`);
        summary.profile = rows.length;
      }
    }

    if (targetsIn.length > 0) {
      const { data: existing } = await supabase
        .from("nutrition_target")
        .select("key")
        .eq("user_id", user.id);
      const existingKeys = new Set(((existing ?? []) as { key: string }[]).map((row) => row.key));
      const rows = targetsIn
        .filter((row) => !existingKeys.has(str(row.key)))
        .filter((row) => str(row.key) !== "")
        .map((row) => ({
          user_id: user.id,
          key: str(row.key),
          target_value: num(row.target_value),
          unit: textOrNull(row.unit),
          min_value: num(row.min_value),
          max_value: num(row.max_value),
          updated_at: new Date().toISOString(),
          note: textOrNull(row.note),
        }));
      if (rows.length > 0) {
        const { error } = await supabase.from("nutrition_target").upsert(rows, { onConflict: "user_id,key" });
        if (error) throw new Error(`영양 목표: ${error.message}`);
        summary.targets = rows.length;
      }
    }

    // ---- 3. 영양제 → 복용 기록 ----------------------------------------------
    const supplementIdMap = new Map<string, string>();
    if (supplementsIn.length > 0) {
      // 영양제는 날짜와 무관하게 SUP-001, SUP-002 … 로 이어서 채번한다.
      const { data: existingSupplements } = await supabase
        .from("supplement")
        .select("id")
        .eq("user_id", user.id)
        .like("id", "SUP-%");
      let nextSup = 1;
      for (const row of (existingSupplements ?? []) as { id: string }[]) {
        const match = /^SUP-(\d+)$/.exec(row.id);
        if (match) nextSup = Math.max(nextSup, Number(match[1]) + 1);
      }

      const rows = supplementsIn.map((row) => {
        const raw = str(row.id, `SUP-${Math.floor(Math.random() * 900 + 100)}`);
        const next = `SUP-${String(nextSup).padStart(3, "0")}`;
        nextSup += 1;
        supplementIdMap.set(raw, next);
        return {
          user_id: user.id,
          id: next,
          name: str(row.name, "영양제"),
          dosage: textOrNull(row.dosage),
          timing: pickOneOrNull(row.timing, SUPPLEMENT_TIMINGS),
          frequency: textOrNull(row.frequency),
          is_active: row.is_active === undefined ? true : bool(row.is_active),
          purpose: textOrNull(row.purpose),
          memo: textOrNull(row.memo),
        };
      });
      const { error } = await insertChunked(supabase, "supplement", rows);
      if (error) throw new Error(error);
      track("supplement", "id", rows.map((row) => row.id));
      summary.supplements = rows.length;
    }

    if (supplementLogsIn.length > 0) {
      const rows = supplementLogsIn
        .map((row) => {
          const date = dateOr(row.date, today);
          const oldId = str(row.supplement_id);
          const newSupplementId = supplementIdMap.get(oldId);
          if (!newSupplementId) return null;
          return {
            user_id: user.id,
            id: `SUPL-${compact(date)}-${newSupplementId.replace(/[^A-Za-z0-9]/g, "").slice(-6)}`,
            supplement_id: newSupplementId,
            date,
            taken_at: stampOrNull(row.taken_at) ?? new Date().toISOString(),
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      const { error } = await insertChunked(supabase, "supplement_log", rows);
      if (error) throw new Error(error);
      track("supplement_log", "id", rows.map((row) => row.id));
      summary.supplementLogs = rows.length;
    }

    // ---- 4. 운동 세션 → 세트 --------------------------------------------------
    const sessionIdMap = new Map<string, string>();
    if (sessionsIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "workout_session", "session_id", "WO");
      const ordered = sessionsIn
        .slice()
        .sort((a, b) => str(a.session_id).localeCompare(str(b.session_id)));
      const rows = ordered.map((row) => {
        const date = dateOr(row.date, today);
        const newId = `WO-${compact(date)}-${takeNumber(numbers, compact(date))}`;
        sessionIdMap.set(str(row.session_id), newId);
        return {
          user_id: user.id,
          session_id: newId,
          date,
          start_time: timeOrNull(row.start_time),
          end_time: timeOrNull(row.end_time),
          duration_min: num(row.duration_min) === null ? null : Math.round(Number(row.duration_min)),
          category: pickOne(row.category, WORKOUT_CATEGORIES, "웨이트"),
          title: str(row.title, "운동"),
          rpe: num(row.rpe) === null ? null : Math.round(Number(row.rpe)),
          estimated_kcal: num(row.estimated_kcal),
          memo: textOrNull(row.memo),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "workout_session", rows);
      if (error) throw new Error(error);
      track("workout_session", "session_id", rows.map((row) => row.session_id));
      summary.sessions = rows.length;
    }

    if (setsIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "workout_set", "id", "WOS");
      const rows = setsIn
        .map((row) => {
          const newSessionId = sessionIdMap.get(str(row.session_id));
          if (!newSessionId) return null;
          const date = newSessionId.split("-")[1] ?? compact(today);
          return {
            user_id: user.id,
            id: `WOS-${date}-${takeNumber(numbers, date)}`,
            session_id: newSessionId,
            exercise_order: num(row.exercise_order) === null ? 1 : Math.round(Number(row.exercise_order)),
            exercise_name: str(row.exercise_name, "운동"),
            body_part: pickOneOrNull(row.body_part, BODY_PARTS),
            set_number: num(row.set_number) === null ? null : Math.round(Number(row.set_number)),
            weight_kg: num(row.weight_kg),
            reps: num(row.reps) === null ? null : Math.round(Number(row.reps)),
            duration_sec: num(row.duration_sec) === null ? null : Math.round(Number(row.duration_sec)),
            distance_km: num(row.distance_km),
            memo: textOrNull(row.memo),
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      const { error } = await insertChunked(supabase, "workout_set", rows);
      if (error) throw new Error(error);
      track("workout_set", "id", rows.map((row) => row.id));
      summary.sets = rows.length;
    }

    // ---- 5. 식단 · 섭취 계획 · 수분 · 체중 · 컨디션 -----------------------------
    if (mealsIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "meal_log", "id", "MEAL");
      const rows = sortedByDate(mealsIn, "date").map((row) => {
        const date = dateOr(row.date, today);
        return {
          user_id: user.id,
          id: `MEAL-${compact(date)}-${takeNumber(numbers, compact(date))}`,
          date,
          time: timeOrNull(row.time),
          meal_type: pickOne(row.meal_type, MEAL_TYPES, "아침"),
          food_name: str(row.food_name, "식사"),
          amount_desc: textOrNull(row.amount_desc),
          calories_kcal: num(row.calories_kcal),
          carbs_g: num(row.carbs_g),
          protein_g: num(row.protein_g),
          fat_g: num(row.fat_g),
          sugar_g: num(row.sugar_g),
          sodium_mg: num(row.sodium_mg),
          fiber_g: num(row.fiber_g),
          memo: textOrNull(row.memo),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "meal_log", rows);
      if (error) throw new Error(error);
      track("meal_log", "id", rows.map((row) => row.id));
      summary.meals = rows.length;
    }

    if (plansIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "intake_plan", "id", "PLAN");
      const rows = sortedByDate(plansIn, "target_date").map((row) => {
        const date = dateOr(row.target_date, today);
        return {
          user_id: user.id,
          id: `PLAN-${compact(date)}-${takeNumber(numbers, compact(date))}`,
          target_date: date,
          meal_type: pickOne(row.meal_type, MEAL_TYPES, "아침"),
          food_name: str(row.food_name, "식사"),
          calories_kcal: num(row.calories_kcal),
          carbs_g: num(row.carbs_g),
          protein_g: num(row.protein_g),
          fat_g: num(row.fat_g),
          status: pickOne(row.status, INTAKE_STATUSES, "예정"),
          memo: textOrNull(row.memo),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "intake_plan", rows);
      if (error) throw new Error(error);
      track("intake_plan", "id", rows.map((row) => row.id));
      summary.plans = rows.length;
    }

    if (watersIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "water_log", "id", "WATER");
      const rows = sortedByDate(watersIn, "date").map((row) => {
        const date = dateOr(row.date, today);
        return {
          user_id: user.id,
          id: `WATER-${compact(date)}-${takeNumber(numbers, compact(date))}`,
          date,
          time: timeOrNull(row.time),
          amount_ml: Math.max(1, Math.min(Math.round(num(row.amount_ml) ?? 250), 10000)),
          memo: textOrNull(row.memo),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "water_log", rows);
      if (error) throw new Error(error);
      track("water_log", "id", rows.map((row) => row.id));
      summary.waters = rows.length;
    }

    if (weightsIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "weight_log", "id", "WT");
      const rows = sortedByDate(weightsIn, "date")
        .filter((row) => {
          const value = num(row.weight_kg);
          return value !== null && value > 0 && value < 500;
        })
        .map((row) => {
        const date = dateOr(row.date, today);
        return {
          user_id: user.id,
          id: `WT-${compact(date)}-${takeNumber(numbers, compact(date))}`,
          date,
          time: timeOrNull(row.time),
          weight_kg: num(row.weight_kg),
          is_measured: bool(row.is_measured),
          condition: pickOne(row.condition, WEIGHT_CONDITIONS, "기타"),
          body_fat_pct: num(row.body_fat_pct),
          muscle_mass_kg: num(row.muscle_mass_kg),
          memo: textOrNull(row.memo),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "weight_log", rows);
      if (error) throw new Error(error);
      track("weight_log", "id", rows.map((row) => row.id));
      summary.weights = rows.length;
    }

    if (conditionsIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "condition_log", "id", "CD");
      const rows = sortedByDate(conditionsIn, "date").map((row) => {
        const date = dateOr(row.date, today);
        return {
          user_id: user.id,
          id: `CD-${compact(date)}-${takeNumber(numbers, compact(date))}`,
          date,
          sleep_hours: num(row.sleep_hours),
          sleep_quality: num(row.sleep_quality) === null ? null : Math.round(Number(row.sleep_quality)),
          energy_level: num(row.energy_level) === null ? null : Math.round(Number(row.energy_level)),
          fatigue_level: num(row.fatigue_level) === null ? null : Math.round(Number(row.fatigue_level)),
          soreness: textOrNull(row.soreness),
          digestion_bowel: textOrNull(row.digestion_bowel),
          memo: textOrNull(row.memo),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "condition_log", rows);
      if (error) throw new Error(error);
      track("condition_log", "id", rows.map((row) => row.id));
      summary.conditions = rows.length;
    }

    // ---- 6. 프로그램 → 요일/종목/식단 규칙 ------------------------------------
    if (programsIn.length > 0) {
      const numbers = await nextNumbers(supabase, user.id, "program", "id", "PROG");
      const programIdMap = new Map<string, string>();
      const programRows = sortedByDate(programsIn, "start_date").map((row) => {
        const date = dateOr(row.start_date, today);
        const newId = `PROG-${compact(date)}-${takeNumber(numbers, compact(date))}`;
        programIdMap.set(str(row.id), newId);
        return {
          user_id: user.id,
          id: newId,
          name: str(row.name, "프로그램"),
          kind: pickOne(row.kind, PROGRAM_KINDS, "통합"),
          goal_type: textOrNull(row.goal_type),
          start_date: date,
          end_date: /^\d{4}-\d{2}-\d{2}$/.test(str(row.end_date)) ? str(row.end_date) : null,
          weeks: num(row.weeks) === null ? null : Math.round(Number(row.weeks)),
          description: textOrNull(row.description),
          is_active: bool(row.is_active),
          created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
        };
      });
      const { error } = await insertChunked(supabase, "program", programRows);
      if (error) throw new Error(error);
      track("program", "id", programRows.map((row) => row.id));
      summary.programs = programRows.length;

      const workoutRows = rowsOf(payload, "program_workout")
        .map((row) => {
          const programId = programIdMap.get(str(row.program_id));
          if (!programId) return null;
          const weekday = Math.max(1, Math.min(Math.round(num(row.weekday) ?? 1), 7));
          return {
            user_id: user.id,
            id: `${programId}-W${weekday}`,
            program_id: programId,
            weekday,
            title: str(row.title, "운동"),
            category: pickOne(row.category, WORKOUT_CATEGORIES, "웨이트"),
            duration_min: num(row.duration_min) === null ? null : Math.round(Number(row.duration_min)),
            note: textOrNull(row.note),
            created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      if (workoutRows.length > 0) {
        const { error: workoutError } = await insertChunked(supabase, "program_workout", workoutRows);
        if (workoutError) throw new Error(workoutError);
        track("program_workout", "id", workoutRows.map((row) => row.id));
      }

      const exerciseRows = rowsOf(payload, "program_exercise")
        .map((row) => {
          const programId = programIdMap.get(str(row.program_id));
          if (!programId) return null;
          const weekday = Math.max(1, Math.min(Math.round(num(row.weekday) ?? 1), 7));
          const order = Math.max(1, Math.round(num(row.exercise_order) ?? 1));
          return {
            user_id: user.id,
            id: `${programId}-W${weekday}-E${order}-${Math.floor(Math.random() * 900 + 100)}`,
            program_id: programId,
            weekday,
            exercise_order: order,
            exercise_name: str(row.exercise_name, "운동"),
            body_part: pickOneOrNull(row.body_part, BODY_PARTS),
            target_sets: num(row.target_sets) === null ? null : Math.round(Number(row.target_sets)),
            target_reps: num(row.target_reps) === null ? null : Math.round(Number(row.target_reps)),
            target_weight_kg: num(row.target_weight_kg),
            target_duration_min:
              num(row.target_duration_min) === null ? null : Math.round(Number(row.target_duration_min)),
            memo: textOrNull(row.memo),
            created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      if (exerciseRows.length > 0) {
        const { error: exerciseError } = await insertChunked(supabase, "program_exercise", exerciseRows);
        if (exerciseError) throw new Error(exerciseError);
        track("program_exercise", "id", exerciseRows.map((row) => row.id));
      }

      const mealRows = rowsOf(payload, "program_meal_rule")
        .map((row) => {
          const programId = programIdMap.get(str(row.program_id));
          if (!programId) return null;
          return {
            user_id: user.id,
            id: `${programId}-M${Math.floor(Math.random() * 90000 + 10000)}`,
            program_id: programId,
            meal_type: pickOne(row.meal_type, MEAL_TYPES, "아침"),
            food_name: str(row.food_name, "식사"),
            calories_kcal: num(row.calories_kcal),
            carbs_g: num(row.carbs_g),
            protein_g: num(row.protein_g),
            fat_g: num(row.fat_g),
            memo: textOrNull(row.memo),
            created_at: stampOrNull(row.created_at) ?? new Date().toISOString(),
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);
      if (mealRows.length > 0) {
        const { error: mealError } = await insertChunked(supabase, "program_meal_rule", mealRows);
        if (mealError) throw new Error(mealError);
        track("program_meal_rule", "id", mealRows.map((row) => row.id));
      }

      // 활성 프로그램은 하나만: 이번에 옮긴 프로그램이 활성이면 나머지를 끈다.
      const activeProgram = programRows.find((row) => row.is_active);
      if (activeProgram) {
        await supabase
          .from("program")
          .update({ is_active: false })
          .eq("user_id", user.id)
          .eq("is_active", true)
          .neq("id", activeProgram.id);
      }
    }

    // ---- 7. 관리 정책 (기본 정책이 없는 계정만) -------------------------------
    const { data: policyData } = await supabase.from("health_policy").select("id").eq("user_id", user.id);
    const existingPolicyIds = new Set(((policyData ?? []) as { id: string }[]).map((row) => row.id));
    if (existingPolicyIds.size === 0) {
      const policyRows: { id: string; category: string; rule_name: string; rule_description: string; is_active: boolean }[] =
        policiesIn.length > 0
          ? policiesIn
              .filter((row) => /^POLICY-/.test(str(row.id)))
              .map((row) => ({
                id: str(row.id),
                category: str(row.category, "데이터 처리"),
                rule_name: str(row.rule_name, "기록 규칙"),
                rule_description: str(row.rule_description),
                is_active: row.is_active === undefined ? true : bool(row.is_active),
              }))
          : DEFAULT_POLICIES.map(([id, category, name, description]) => ({
              id: String(id),
              category: String(category),
              rule_name: String(name),
              rule_description: String(description),
              is_active: true,
            }));

      if (policyRows.length > 0) {
        const rows = policyRows.map((row) => ({ ...row, user_id: user.id }));
        const { error } = await supabase
          .from("health_policy")
          .upsert(rows, { onConflict: "user_id,id", ignoreDuplicates: true });
        if (error) throw new Error(`관리 정책: ${error.message}`);
        summary.policies = rows.length;
      }
    }

    const total = Object.values(summary).reduce((acc, value) => acc + value, 0);
    return { ok: true, summary, total };
  } catch (error) {
    await rollback();
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: "error", message };
  }
}

function sortedByDate(rows: Row[], field: string): Row[] {
  return rows
    .slice()
    .sort((a, b) => str(a[field]).localeCompare(str(b[field])));
}
