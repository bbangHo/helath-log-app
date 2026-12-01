import type { GuestState, GuestTable } from "@/lib/guest/store";
import { readGuest, updateGuest, GUEST_USER_ID } from "@/lib/guest/store";
import { boolValue, dateValue, intOrNull, numOrNull, pick, str, strOrNull, timeOrNull } from "@/lib/form";
import { PROGRAM_TEMPLATES } from "@/lib/program-templates";
import { DEFAULT_POLICIES, PROFILE_KEYS, TARGET_KEYS } from "@/lib/settings-keys";

/**
 * 게스트 모드의 쓰기 동작.
 * 서버 액션(src/app/actions/*)과 같은 검증·채번 규칙·부수 효과를 localStorage 위에서 수행하고,
 * 화면이 이동해야 할 경로(성공/오류 안내가 붙은 경로)만 돌려준다. 실제 이동은 호출하는 쪽이 한다.
 */

export type GuestMutation = (formData: FormData) => Promise<string>;

export function safePath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/")) return fallback;
  return value;
}

export function withError(path: string, message: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}error=${encodeURIComponent(message)}`;
}

const idColumnByTable: Partial<Record<GuestTable, string>> = {
  meal_log: "id",
  intake_plan: "id",
  water_log: "id",
  weight_log: "id",
  condition_log: "id",
  workout_session: "session_id",
  workout_set: "id",
  supplement: "id",
  supplement_log: "id",
  program: "id",
  program_workout: "id",
  program_exercise: "id",
  program_meal_rule: "id",
};

/** {접두어}-YYYYMMDD-NNN 채번 (서버의 nextRecordId 와 같은 규칙: 같은 날짜 안에서 001부터) */
function nextId(
  state: GuestState,
  table: GuestTable,
  prefix: string,
  date: string,
): { id: string; next: number } {
  const compact = date.replace(/-/g, "");
  const column = idColumnByTable[table] ?? "id";
  const stem = `${prefix}-${compact}-`;
  const count = state.tables[table].filter((row) => String(row[column] ?? "").startsWith(stem)).length;
  const next = count + 1;
  return { id: `${stem}${String(next).padStart(3, "0")}`, next };
}

function idTaken(state: GuestState, table: GuestTable, id: string): boolean {
  const column = idColumnByTable[table] ?? "id";
  return state.tables[table].some((row) => String(row[column] ?? "") === id);
}

function insertRow(state: GuestState, table: GuestTable, row: Record<string, unknown>): string | null {
  const column = idColumnByTable[table] ?? "id";
  const id = String(row[column] ?? "");
  if (id && idTaken(state, table, id)) return "duplicate";
  state.tables[table].push({
    user_id: GUEST_USER_ID,
    created_at: new Date().toISOString(),
    ...row,
  });
  return null;
}

function removeWhere(state: GuestState, table: GuestTable, predicate: (row: Record<string, unknown>) => boolean) {
  state.tables[table] = state.tables[table].filter((row) => !predicate(row));
}

function upsertProfileValue(state: GuestState, key: string, value: string | null, unit: string | null, note?: string) {
  const existing = state.tables.health_profile.find((row) => row.key === key);
  if (existing) {
    existing.value = value;
    existing.unit = unit;
    existing.updated_at = new Date().toISOString();
    if (note !== undefined) existing.note = note;
    return;
  }
  state.tables.health_profile.push({
    user_id: GUEST_USER_ID,
    key,
    value,
    unit,
    updated_at: new Date().toISOString(),
    note: note ?? null,
  });
}

function upsertTargetValue(state: GuestState, key: string, value: number | null, unit: string | null) {
  const existing = state.tables.nutrition_target.find((row) => row.key === key);
  if (existing) {
    existing.target_value = value;
    existing.unit = unit;
    existing.updated_at = new Date().toISOString();
    return;
  }
  state.tables.nutrition_target.push({
    user_id: GUEST_USER_ID,
    key,
    target_value: value,
    unit,
    min_value: null,
    max_value: null,
    updated_at: new Date().toISOString(),
    note: null,
  });
}

// ---- 식단 · 수분 · 영양제 ------------------------------------------------------

export const guestAddMeal: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/meals");
  const date = dateValue(formData, "date") || todayGuess();
  const foodName = str(formData, "food_name");
  if (!foodName) return withError(back, "음식 이름을 입력해 주세요.");

  let failure: string | null = "unknown";
  updateGuest((state) => {
    const { id } = nextId(state, "meal_log", "MEAL", date);
    failure = insertRow(state, "meal_log", {
      id,
      date,
      time: timeOrNull(formData, "time"),
      meal_type: pick(formData, "meal_type", ["아침", "점심", "저녁", "간식"] as const, "아침"),
      food_name: foodName,
      amount_desc: strOrNull(formData, "amount_desc"),
      calories_kcal: numOrNull(formData, "calories_kcal"),
      carbs_g: numOrNull(formData, "carbs_g"),
      protein_g: numOrNull(formData, "protein_g"),
      fat_g: numOrNull(formData, "fat_g"),
      sugar_g: numOrNull(formData, "sugar_g"),
      sodium_mg: numOrNull(formData, "sodium_mg"),
      fiber_g: numOrNull(formData, "fiber_g"),
      memo: strOrNull(formData, "memo"),
    });
  });
  if (failure) return withError(back, "식단 저장 실패: 잠시 후 다시 시도해 주세요.");
  return back;
};

export const guestDeleteMeal: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/meals");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "meal_log", (row) => row.id === id));
  return back;
};

export const guestAddIntakePlan: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const date = dateValue(formData, "target_date") || todayGuess();
  const foodName = str(formData, "food_name");
  if (!foodName) return withError(back, "음식 이름을 입력해 주세요.");

  updateGuest((state) => {
    const { id } = nextId(state, "intake_plan", "PLAN", date);
    insertRow(state, "intake_plan", {
      id,
      target_date: date,
      meal_type: pick(formData, "meal_type", ["아침", "점심", "저녁", "간식"] as const, "아침"),
      food_name: foodName,
      calories_kcal: numOrNull(formData, "calories_kcal"),
      carbs_g: numOrNull(formData, "carbs_g"),
      protein_g: numOrNull(formData, "protein_g"),
      fat_g: numOrNull(formData, "fat_g"),
      status: pick(formData, "status", ["예정", "완료", "취소"] as const, "예정"),
      memo: strOrNull(formData, "memo"),
    });
  });
  return back;
};

export const guestUpdateIntakePlanStatus: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const id = str(formData, "id");
  const status = pick(formData, "status", ["예정", "완료", "취소"] as const, "예정");
  if (id) {
    updateGuest((state) => {
      const row = state.tables.intake_plan.find((item) => item.id === id);
      if (row) row.status = status;
    });
  }
  return back;
};

export const guestDeleteIntakePlan: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "intake_plan", (row) => row.id === id));
  return back;
};

export const guestAddWater: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/");
  const date = dateValue(formData, "date") || todayGuess();
  const amount = intOrNull(formData, "amount_ml") ?? 250;

  updateGuest((state) => {
    const { id } = nextId(state, "water_log", "WATER", date);
    insertRow(state, "water_log", {
      id,
      date,
      time: timeOrNull(formData, "time"),
      amount_ml: Math.max(1, Math.min(amount, 10000)),
      memo: strOrNull(formData, "memo"),
    });
  });
  return back;
};

export const guestDeleteWater: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "water_log", (row) => row.id === id));
  return back;
};

export const guestToggleSupplementTaken: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/");
  const date = dateValue(formData, "date") || todayGuess();
  const supplementId = str(formData, "supplement_id");
  const taken = boolValue(formData, "taken");
  if (!supplementId) return back;

  updateGuest((state) => {
    if (taken) {
      const exists = state.tables.supplement_log.some(
        (row) => row.supplement_id === supplementId && row.date === date,
      );
      if (exists) return;
      const compact = date.replace(/-/g, "");
      insertRow(state, "supplement_log", {
        id: `SUPL-${compact}-${supplementId.replace(/[^A-Za-z0-9]/g, "").slice(-6)}`,
        supplement_id: supplementId,
        date,
        taken_at: new Date().toISOString(),
      });
    } else {
      removeWhere(
        state,
        "supplement_log",
        (row) => row.supplement_id === supplementId && row.date === date,
      );
    }
  });
  return back;
};

// ---- 체중 · 컨디션 ------------------------------------------------------------

export const guestAddWeight: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/body");
  const date = dateValue(formData, "date") || todayGuess();
  const weight = numOrNull(formData, "weight_kg");
  if (weight === null || weight <= 0 || weight >= 500) {
    return withError(back, "체중(kg)을 올바르게 입력해 주세요.");
  }
  const measured = boolValue(formData, "is_measured");

  let failure: string | null = "unknown";
  updateGuest((state) => {
    const { id } = nextId(state, "weight_log", "WT", date);
    failure = insertRow(state, "weight_log", {
      id,
      date,
      time: timeOrNull(formData, "time"),
      weight_kg: weight,
      is_measured: measured,
      condition: pick(formData, "condition", ["공복", "식후", "운동후", "취침전", "기타"] as const, "기타"),
      body_fat_pct: numOrNull(formData, "body_fat_pct"),
      muscle_mass_kg: numOrNull(formData, "muscle_mass_kg"),
      memo: strOrNull(formData, "memo"),
    });
    if (measured && !failure) {
      upsertProfileValue(state, "current_weight_kg", String(weight), "kg", `${date} 실측 기준 자동 반영`);
    }
  });
  if (failure) return withError(back, "체중 저장 실패: 잠시 후 다시 시도해 주세요.");
  return back;
};

export const guestDeleteWeight: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/body");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "weight_log", (row) => row.id === id));
  return back;
};

export const guestAddCondition: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/body");
  const date = dateValue(formData, "date") || todayGuess();

  updateGuest((state) => {
    const { id } = nextId(state, "condition_log", "CD", date);
    insertRow(state, "condition_log", {
      id,
      date,
      sleep_hours: numOrNull(formData, "sleep_hours"),
      sleep_quality: intOrNull(formData, "sleep_quality"),
      energy_level: intOrNull(formData, "energy_level"),
      fatigue_level: intOrNull(formData, "fatigue_level"),
      soreness: strOrNull(formData, "soreness"),
      digestion_bowel: strOrNull(formData, "digestion_bowel"),
      memo: strOrNull(formData, "memo"),
    });
  });
  return back;
};

export const guestDeleteCondition: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/body");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "condition_log", (row) => row.id === id));
  return back;
};

// ---- 운동 ---------------------------------------------------------------------

export const guestAddWorkoutSession: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/workouts");
  const date = dateValue(formData, "date") || todayGuess();
  const title = str(formData, "title");
  if (!title) return withError(back, "운동 이름을 입력해 주세요.");

  let newId: string | null = null;
  let failure: string | null = "unknown";
  updateGuest((state) => {
    const { id } = nextId(state, "workout_session", "WO", date);
    newId = id;
    failure = insertRow(state, "workout_session", {
      session_id: id,
      date,
      start_time: timeOrNull(formData, "start_time"),
      end_time: timeOrNull(formData, "end_time"),
      duration_min: intOrNull(formData, "duration_min"),
      category: pick(formData, "category", ["웨이트", "유산소", "혼합", "기타"] as const, "웨이트"),
      title,
      rpe: intOrNull(formData, "rpe"),
      estimated_kcal: numOrNull(formData, "estimated_kcal"),
      memo: strOrNull(formData, "memo"),
    });
  });

  if (failure) return withError(back, "운동 저장 실패: 잠시 후 다시 시도해 주세요.");
  return newId ? `/workouts/${newId}` : back;
};

export const guestDeleteWorkoutSession: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/workouts");
  const sessionId = str(formData, "session_id");
  if (sessionId) {
    updateGuest((state) => {
      removeWhere(state, "workout_set", (row) => row.session_id === sessionId);
      removeWhere(state, "workout_session", (row) => row.session_id === sessionId);
    });
  }
  return back;
};

export const guestAddWorkoutSet: GuestMutation = async (formData) => {
  const sessionId = str(formData, "session_id");
  const back = safePath(str(formData, "redirect_to"), `/workouts/${sessionId}`);
  const exerciseName = str(formData, "exercise_name");
  if (!sessionId) return withError("/workouts", "운동 세션을 찾을 수 없습니다.");
  if (!exerciseName) return withError(back, "종목 이름을 입력해 주세요.");

  let failure: string | null = "unknown";
  updateGuest((state) => {
    const existing = state.tables.workout_set
      .filter((row) => row.session_id === sessionId)
      .map((row) => Number(row.exercise_order ?? 0));
    const nextOrder = existing.length > 0 ? Math.max(...existing) + 1 : 1;
    const { id } = nextId(state, "workout_set", "WOS", todayGuess());
    failure = insertRow(state, "workout_set", {
      id,
      session_id: sessionId,
      exercise_order: nextOrder,
      exercise_name: exerciseName,
      body_part: str(formData, "body_part")
        ? pick(formData, "body_part", ["가슴", "등", "하체", "어깨", "팔", "코어", "유산소"] as const, "가슴")
        : null,
      set_number: intOrNull(formData, "set_number"),
      weight_kg: numOrNull(formData, "weight_kg"),
      reps: intOrNull(formData, "reps"),
      duration_sec: intOrNull(formData, "duration_sec"),
      distance_km: numOrNull(formData, "distance_km"),
      memo: strOrNull(formData, "memo"),
    });
  });

  if (failure) return withError(back, "운동 상세 저장 실패: 잠시 후 다시 시도해 주세요.");
  return back;
};

export const guestDeleteWorkoutSet: GuestMutation = async (formData) => {
  const sessionId = str(formData, "session_id");
  const back = safePath(str(formData, "redirect_to"), `/workouts/${sessionId}`);
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "workout_set", (row) => row.id === id));
  return back;
};

// ---- 프로그램 -----------------------------------------------------------------

function deactivateOtherPrograms(state: GuestState, keepId: string) {
  for (const program of state.tables.program) {
    if (String(program.id) !== keepId) program.is_active = false;
  }
}

export const guestCreateProgram: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const name = str(formData, "name");
  if (!name) return withError(back, "프로그램 이름을 입력해 주세요.");

  const today = todayGuess();
  const startDate = dateValue(formData, "start_date") || today;
  const endDate = dateValue(formData, "end_date");
  const weeks = intOrNull(formData, "weeks");

  updateGuest((state) => {
    const { id } = nextId(state, "program", "PROG", today);
    insertRow(state, "program", {
      id,
      name,
      kind: pick(formData, "kind", ["통합", "운동", "식단"] as const, "통합"),
      goal_type: strOrNull(formData, "goal_type"),
      start_date: startDate,
      end_date: endDate || null,
      weeks: weeks && weeks > 0 ? weeks : null,
      description: strOrNull(formData, "description"),
      is_active: true,
    });
    deactivateOtherPrograms(state, id);
  });

  return "/programs?tab=plan&created=1";
};

export const guestCreateProgramFromTemplate: GuestMutation = async (formData) => {
  const key = str(formData, "template");
  const template = PROGRAM_TEMPLATES.find((item) => item.key === key);
  if (!template) return withError(safePath(str(formData, "redirect_to"), "/programs?tab=manage"), "템플릿을 찾을 수 없습니다.");

  const today = todayGuess();
  updateGuest((state) => {
    const { id } = nextId(state, "program", "PROG", today);
    insertRow(state, "program", {
      id,
      name: template.name,
      kind: template.kind,
      goal_type: template.goalType,
      start_date: today,
      end_date: null,
      weeks: template.weeks,
      description: template.description,
      is_active: true,
    });

    for (const day of template.days) {
      insertRow(state, "program_workout", {
        id: `${id}-W${day.weekday}`,
        program_id: id,
        weekday: day.weekday,
        title: day.title,
        category: day.category,
        duration_min: day.durationMin ?? null,
        note: day.note ?? null,
      });
      day.exercises.forEach((exercise, index) => {
        insertRow(state, "program_exercise", {
          id: `${id}-W${day.weekday}-E${index + 1}`,
          program_id: id,
          weekday: day.weekday,
          exercise_order: index + 1,
          exercise_name: exercise.name,
          body_part: exercise.bodyPart ?? null,
          target_sets: exercise.sets ?? null,
          target_reps: exercise.reps ?? null,
          target_weight_kg: exercise.weightKg ?? null,
          target_duration_min: exercise.durationMin ?? null,
          memo: exercise.memo ?? null,
        });
      });
    }

    template.meals.forEach((meal, index) => {
      insertRow(state, "program_meal_rule", {
        id: `${id}-M${index + 1}`,
        program_id: id,
        meal_type: meal.mealType,
        food_name: meal.foodName,
        calories_kcal: meal.calories,
        carbs_g: meal.carbs,
        protein_g: meal.protein,
        fat_g: meal.fat,
        memo: meal.memo ?? null,
      });
    });

    deactivateOtherPrograms(state, id);
  });

  return "/programs?tab=today&created=1";
};

export const guestDeleteProgram: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const id = str(formData, "id");
  if (id) {
    updateGuest((state) => {
      removeWhere(state, "program_exercise", (row) => row.program_id === id);
      removeWhere(state, "program_workout", (row) => row.program_id === id);
      removeWhere(state, "program_meal_rule", (row) => row.program_id === id);
      removeWhere(state, "program", (row) => row.id === id);
    });
  }
  return back;
};

export const guestToggleProgramActive: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const id = str(formData, "id");
  const active = str(formData, "active") === "true";
  if (id) {
    updateGuest((state) => {
      const program = state.tables.program.find((row) => row.id === id);
      if (program) program.is_active = active;
      if (active) deactivateOtherPrograms(state, id);
    });
  }
  return back;
};

export const guestAddWorkoutDay: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const programId = str(formData, "program_id");
  const weekday = intOrNull(formData, "weekday") ?? 1;
  const title = str(formData, "title");
  if (!programId) return withError(back, "프로그램을 먼저 선택해 주세요.");
  if (!title) return withError(back, "운동 이름을 입력해 주세요.");

  let duplicate = false;
  updateGuest((state) => {
    duplicate = state.tables.program_workout.some(
      (row) => row.program_id === programId && Number(row.weekday) === weekday,
    );
    if (duplicate) return;
    insertRow(state, "program_workout", {
      id: `${programId}-W${weekday}`,
      program_id: programId,
      weekday,
      title,
      category: pick(formData, "category", ["웨이트", "유산소", "혼합", "기타"] as const, "웨이트"),
      duration_min: intOrNull(formData, "duration_min"),
      note: strOrNull(formData, "note"),
    });
  });

  if (duplicate) {
    const labels = ["", "월", "화", "수", "목", "금", "토", "일"];
    return withError(
      back,
      `${labels[weekday] ?? ""}요일에는 이미 계획이 있습니다. 그 요일을 수정하려면 기존 계획을 지우고 다시 추가해 주세요.`,
    );
  }
  return back;
};

export const guestDeleteWorkoutDay: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const programId = str(formData, "program_id");
  const weekday = intOrNull(formData, "weekday");
  if (programId && weekday !== null) {
    updateGuest((state) => {
      removeWhere(
        state,
        "program_exercise",
        (row) => row.program_id === programId && Number(row.weekday) === weekday,
      );
      removeWhere(
        state,
        "program_workout",
        (row) => row.program_id === programId && Number(row.weekday) === weekday,
      );
    });
  }
  return back;
};

export const guestAddProgramExercise: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const programId = str(formData, "program_id");
  const weekday = intOrNull(formData, "weekday");
  const name = str(formData, "exercise_name");
  if (!programId || weekday === null) return withError(back, "프로그램과 요일을 선택해 주세요.");
  if (!name) return withError(back, "종목 이름을 입력해 주세요.");

  updateGuest((state) => {
    const orders = state.tables.program_exercise
      .filter((row) => row.program_id === programId && Number(row.weekday) === weekday)
      .map((row) => Number(row.exercise_order ?? 0));
    const nextOrder = orders.length > 0 ? Math.max(...orders) + 1 : 1;
    insertRow(state, "program_exercise", {
      id: `${programId}-W${weekday}-E${nextOrder}-${Math.floor(Math.random() * 900 + 100)}`,
      program_id: programId,
      weekday,
      exercise_order: nextOrder,
      exercise_name: name,
      body_part: str(formData, "body_part")
        ? pick(formData, "body_part", ["가슴", "등", "하체", "어깨", "팔", "코어", "유산소"] as const, "가슴")
        : null,
      target_sets: intOrNull(formData, "target_sets"),
      target_reps: intOrNull(formData, "target_reps"),
      target_weight_kg: numOrNull(formData, "target_weight_kg"),
      target_duration_min: intOrNull(formData, "target_duration_min"),
      memo: strOrNull(formData, "memo"),
    });
  });
  return back;
};

export const guestDeleteProgramExercise: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "program_exercise", (row) => row.id === id));
  return back;
};

export const guestAddMealRule: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=diet");
  const programId = str(formData, "program_id");
  const foodName = str(formData, "food_name");
  if (!programId) return withError(back, "프로그램을 먼저 선택해 주세요.");
  if (!foodName) return withError(back, "식단 내용을 입력해 주세요.");

  updateGuest((state) => {
    const count = state.tables.program_meal_rule.filter((row) => row.program_id === programId).length;
    insertRow(state, "program_meal_rule", {
      id: `${programId}-M${count + 1}-${Math.floor(Math.random() * 900 + 100)}`,
      program_id: programId,
      meal_type: pick(formData, "meal_type", ["아침", "점심", "저녁", "간식"] as const, "아침"),
      food_name: foodName,
      calories_kcal: numOrNull(formData, "calories_kcal"),
      carbs_g: numOrNull(formData, "carbs_g"),
      protein_g: numOrNull(formData, "protein_g"),
      fat_g: numOrNull(formData, "fat_g"),
      memo: strOrNull(formData, "memo"),
    });
  });
  return back;
};

export const guestDeleteMealRule: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=diet");
  const id = str(formData, "id");
  if (id) updateGuest((state) => removeWhere(state, "program_meal_rule", (row) => row.id === id));
  return back;
};

export const guestLoadTodayWorkout: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=today");
  const programId = str(formData, "program_id");
  const today = todayGuess();
  const weekday = weekdayOfDate(today);
  if (!programId) return withError(back, "프로그램을 선택해 주세요.");

  const state = readGuest();
  const program = state.tables.program.find((row) => row.id === programId);
  if (!program) return withError(back, "프로그램을 찾을 수 없습니다.");

  const workout = state.tables.program_workout.find(
    (row) => row.program_id === programId && Number(row.weekday) === weekday,
  );
  if (!workout) {
    const labels = ["", "월", "화", "수", "목", "금", "토", "일"];
    return withError(back, `오늘(${labels[weekday]})은 이 프로그램에 운동 계획이 없는 날입니다.`);
  }

  const already = state.tables.workout_session.some(
    (row) => row.date === today && row.title === workout.title,
  );
  if (already) {
    return withError(back, "오늘 이 프로그램의 운동이 이미 기록에 있습니다. 운동 기록에서 이어서 채우세요.");
  }

  const exercises = state.tables.program_exercise
    .filter((row) => row.program_id === programId && Number(row.weekday) === weekday)
    .sort((a, b) => Number(a.exercise_order) - Number(b.exercise_order));

  let sessionId: string | null = null;
  updateGuest((draft) => {
    const { id } = nextId(draft, "workout_session", "WO", today);
    sessionId = id;
    insertRow(draft, "workout_session", {
      session_id: id,
      date: today,
      category: workout.category,
      title: workout.title,
      duration_min: workout.duration_min ?? null,
      memo: `[프로그램] ${program.name}${workout.note ? ` · ${workout.note}` : ""}`,
    });

    for (const exercise of exercises) {
      const sets = Math.min(Math.max(Number(exercise.target_sets ?? 1), 1), 10);
      for (let i = 0; i < sets; i += 1) {
        insertRow(draft, "workout_set", {
          id: `${id}-E${exercise.exercise_order}S${i + 1}`,
          session_id: id,
          exercise_order: exercise.exercise_order,
          exercise_name: exercise.exercise_name,
          body_part: exercise.body_part ?? null,
          set_number: i + 1,
          weight_kg: exercise.target_weight_kg ?? null,
          reps: exercise.target_reps ?? null,
          duration_sec: exercise.target_duration_min ? Number(exercise.target_duration_min) * 60 : null,
        });
      }
    }
  });

  return sessionId ? `/workouts/${sessionId}` : back;
};

export const guestLoadTodayMeals: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=today");
  const programId = str(formData, "program_id");
  const today = todayGuess();
  if (!programId) return withError(back, "프로그램을 선택해 주세요.");

  const state = readGuest();
  const program = state.tables.program.find((row) => row.id === programId);
  if (!program) return withError(back, "프로그램을 찾을 수 없습니다.");

  const rules = state.tables.program_meal_rule
    .filter((row) => row.program_id === programId)
    .sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
  if (rules.length === 0) {
    return withError(back, "이 프로그램에는 식단 규칙이 없습니다. 식단 탭에서 먼저 추가해 주세요.");
  }

  const already = state.tables.intake_plan.some(
    (row) => row.target_date === today && String(row.memo ?? "").startsWith(`[프로그램] ${program.name}`),
  );
  if (already) return withError(back, "오늘 섭취 계획에 이미 이 프로그램의 식단이 들어 있습니다.");

  updateGuest((draft) => {
    let cursor = draft.tables.intake_plan.filter((row) => String(row.id).startsWith(`PLAN-${today.replace(/-/g, "")}-`)).length;
    for (const rule of rules) {
      cursor += 1;
      insertRow(draft, "intake_plan", {
        id: `PLAN-${today.replace(/-/g, "")}-${String(cursor).padStart(3, "0")}`,
        target_date: today,
        meal_type: rule.meal_type,
        food_name: rule.food_name,
        calories_kcal: rule.calories_kcal ?? null,
        carbs_g: rule.carbs_g ?? null,
        protein_g: rule.protein_g ?? null,
        fat_g: rule.fat_g ?? null,
        status: "예정",
        memo: `[프로그램] ${program.name}${rule.memo ? ` · ${rule.memo}` : ""}`,
      });
    }
  });

  return "/meals?tab=plan";
};

// ---- 설정 · 프로필 ------------------------------------------------------------

export const guestSaveProfile: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/settings");
  updateGuest((state) => {
    for (const key of PROFILE_KEYS) {
      const unit =
        key === "height_cm" ? "cm" : key === "current_weight_kg" || key === "target_weight_kg" ? "kg" : null;
      upsertProfileValue(state, key, strOrNull(formData, key), unit);
    }
  });
  return `${back}?saved=profile`;
};

export const guestSaveTargets: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/settings");
  updateGuest((state) => {
    for (const { key, unit } of TARGET_KEYS) {
      const raw = str(formData, key).replace(/,/g, "");
      upsertTargetValue(state, key, raw === "" ? null : Number(raw), unit);
    }
  });
  return `${back}?saved=targets`;
};

export const guestAddSupplement: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const name = str(formData, "name");
  if (!name) return withError(back, "영양제 이름을 입력해 주세요.");

  updateGuest((state) => {
    const count = state.tables.supplement.length;
    let id = `SUP-${String(count + 1).padStart(3, "0")}`;
    if (idTaken(state, "supplement", id)) {
      id = `SUP-${String(Math.floor(Math.random() * 900) + 100)}`;
    }
    insertRow(state, "supplement", {
      id,
      name,
      dosage: strOrNull(formData, "dosage"),
      timing: str(formData, "timing") || null,
      frequency: strOrNull(formData, "frequency"),
      is_active: true,
      purpose: strOrNull(formData, "purpose"),
      memo: strOrNull(formData, "memo"),
    });
  });
  return `${back}?saved=supplement`;
};

export const guestToggleSupplementActive: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const id = str(formData, "id");
  const active = boolValue(formData, "is_active");
  if (id) {
    updateGuest((state) => {
      const row = state.tables.supplement.find((item) => item.id === id);
      if (row) row.is_active = active;
    });
  }
  return back;
};

export const guestDeleteSupplement: GuestMutation = async (formData) => {
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const id = str(formData, "id");
  if (id) {
    updateGuest((state) => {
      removeWhere(state, "supplement_log", (row) => row.supplement_id === id);
      removeWhere(state, "supplement", (row) => row.id === id);
    });
  }
  return back;
};

/** 게스트 온보딩: 프로필·영양 목표·기본 정책을 브라우저에 저장한다. */
export async function guestCompleteOnboarding(formData: FormData): Promise<string> {
  const nowIso = new Date().toISOString();
  updateGuest((state) => {
    for (const key of PROFILE_KEYS) {
      const value = key === "timezone" ? "Asia/Seoul (KST)" : strOrNull(formData, key);
      const unit =
        key === "height_cm" ? "cm" : key === "current_weight_kg" || key === "target_weight_kg" ? "kg" : null;
      upsertProfileValue(state, key, value, unit, key === "timezone" ? "모든 기록의 기준 시간대" : undefined);
    }
    for (const { key, unit } of TARGET_KEYS) {
      const raw = str(formData, key).replace(/,/g, "");
      upsertTargetValue(state, key, raw === "" ? null : Number(raw), unit);
    }
    for (const [id, category, ruleName, description] of DEFAULT_POLICIES) {
      if (state.tables.health_policy.some((row) => row.id === id)) continue;
      state.tables.health_policy.push({
        id,
        user_id: GUEST_USER_ID,
        category,
        rule_name: ruleName,
        rule_description: description,
        is_active: true,
        created_at: nowIso,
      });
    }
  });
  return "/?welcome=1";
}

// ---- 작은 도우미 --------------------------------------------------------------

/** 클라이언트에서 KST 오늘 날짜 (서버의 todayKST 와 같은 규칙) */
export function todayGuess(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function weekdayOfDate(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}
