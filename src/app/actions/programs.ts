"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authed, insertWithGeneratedId, safePath, withError } from "@/lib/actions-helpers";
import { dateValue, intOrNull, numOrNull, pick, str, strOrNull } from "@/lib/form";
import { findTemplate } from "@/lib/program-templates";
import { weekdayLabel, weekdayOf } from "@/lib/programs";
import { BODY_PARTS, MEAL_TYPES, WORKOUT_CATEGORIES, type Program, type ProgramMealRule, type ProgramWorkout } from "@/lib/types";
import { compactDate, nextRecordId } from "@/lib/ids";
import { num, todayKST } from "@/lib/utils";

/** 아직 마이그레이션이 적용되지 않은 DB 에서도 앱이 죽지 않도록 안내 문구로 바꾼다. */
function friendlyError(message: string): string {
  if (/relation .* does not exist|schema cache|Could not find the table/i.test(message)) {
    return "프로그램 테이블이 아직 준비되지 않았습니다. supabase/migrations/20261201_program.sql 을 먼저 적용해 주세요.";
  }
  return message;
}

async function deactivateOthers(
  supabase: Awaited<ReturnType<typeof authed>>["supabase"],
  userId: string,
  keepId: string,
) {
  await supabase
    .from("program")
    .update({ is_active: false })
    .eq("user_id", userId)
    .eq("is_active", true)
    .neq("id", keepId);
}

export async function createProgram(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const name = str(formData, "name");
  if (!name) redirect(withError(back, "프로그램 이름을 입력해 주세요."));

  const today = todayKST();
  const startDate = dateValue(formData, "start_date") || today;
  const endDate = dateValue(formData, "end_date");
  const weeks = intOrNull(formData, "weeks");

  const id = await nextRecordId(supabase, "program", "id", "PROG", today);
  const { error } = await supabase.from("program").insert({
    id,
    user_id: user.id,
    name,
    kind: pick(formData, "kind", ["통합", "운동", "식단"] as const, "통합"),
    goal_type: strOrNull(formData, "goal_type"),
    start_date: startDate,
    end_date: endDate || null,
    weeks: weeks && weeks > 0 ? weeks : null,
    description: strOrNull(formData, "description"),
    is_active: true,
  });

  if (error) redirect(withError(back, `프로그램 저장 실패: ${friendlyError(error.message)}`));

  await deactivateOthers(supabase, user.id, id);

  revalidatePath("/programs");
  revalidatePath("/");
  redirect(`/programs?tab=plan&created=1`);
}

export async function createProgramFromTemplate(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const template = findTemplate(str(formData, "template"));
  if (!template) redirect(withError(back, "템플릿을 찾을 수 없습니다."));

  const today = todayKST();
  const id = await nextRecordId(supabase, "program", "id", "PROG", today);

  const { error: programError } = await supabase.from("program").insert({
    id,
    user_id: user.id,
    name: template.name,
    kind: template.kind,
    goal_type: template.goalType,
    start_date: today,
    end_date: null,
    weeks: template.weeks,
    description: template.description,
    is_active: true,
  });

  if (programError) {
    redirect(withError(back, `프로그램 저장 실패: ${friendlyError(programError.message)}`));
  }

  const workoutRows = template.days.map((day) => ({
    id: `${id}-W${day.weekday}`,
    user_id: user.id,
    program_id: id,
    weekday: day.weekday,
    title: day.title,
    category: day.category,
    duration_min: day.durationMin ?? null,
    note: day.note ?? null,
  }));

  const exerciseRows = template.days.flatMap((day) =>
    day.exercises.map((exercise, index) => ({
      id: `${id}-W${day.weekday}-E${index + 1}`,
      user_id: user.id,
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
    })),
  );

  const mealRows = template.meals.map((meal, index) => ({
    id: `${id}-M${index + 1}`,
    user_id: user.id,
    program_id: id,
    meal_type: meal.mealType,
    food_name: meal.foodName,
    calories_kcal: meal.calories,
    carbs_g: meal.carbs,
    protein_g: meal.protein,
    fat_g: meal.fat,
    memo: meal.memo ?? null,
  }));

  const [workoutRes, exerciseRes, mealRes] = await Promise.all([
    supabase.from("program_workout").insert(workoutRows),
    supabase.from("program_exercise").insert(exerciseRows),
    supabase.from("program_meal_rule").insert(mealRows),
  ]);

  const failure = workoutRes.error ?? exerciseRes.error ?? mealRes.error;
  if (failure) {
    // 본체만 남으면 반쪽짜리 프로그램이 되므로 되돌린다.
    await supabase.from("program").delete().eq("user_id", user.id).eq("id", id);
    redirect(withError(back, `프로그램 저장 실패: ${friendlyError(failure.message)}`));
  }

  await deactivateOthers(supabase, user.id, id);

  revalidatePath("/programs");
  revalidatePath("/");
  redirect(`/programs?tab=today&created=1`);
}

export async function deleteProgram(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("program").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `프로그램 삭제 실패: ${friendlyError(error.message)}`));
  }
  revalidatePath("/programs");
  revalidatePath("/");
  redirect(back);
}

export async function toggleProgramActive(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=manage");
  const id = str(formData, "id");
  const active = str(formData, "active") === "true";
  if (id) {
    const { error } = await supabase
      .from("program")
      .update({ is_active: active })
      .eq("user_id", user.id)
      .eq("id", id);
    if (error) redirect(withError(back, `프로그램 변경 실패: ${friendlyError(error.message)}`));
    if (active) await deactivateOthers(supabase, user.id, id);
  }
  revalidatePath("/programs");
  revalidatePath("/");
  redirect(back);
}

export async function addWorkoutDay(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const programId = str(formData, "program_id");
  const weekday = intOrNull(formData, "weekday") ?? weekdayOf(todayKST());
  const title = str(formData, "title");

  if (!programId) redirect(withError(back, "프로그램을 먼저 선택해 주세요."));
  if (!title) redirect(withError(back, "운동 이름을 입력해 주세요."));

  const id = `${programId}-W${weekday}`;
  const { error } = await supabase.from("program_workout").insert({
    id,
    user_id: user.id,
    program_id: programId,
    weekday,
    title,
    category: pick(formData, "category", WORKOUT_CATEGORIES, "웨이트"),
    duration_min: intOrNull(formData, "duration_min"),
    note: strOrNull(formData, "note"),
  });

  if (error) {
    const message =
      error.code === "23505"
        ? `${weekdayLabel(weekday)}요일에는 이미 계획이 있습니다. 그 요일을 수정하려면 기존 계획을 지우고 다시 추가해 주세요.`
        : friendlyError(error.message);
    redirect(withError(back, `요일 계획 저장 실패: ${message}`));
  }

  revalidatePath("/programs");
  redirect(back);
}

export async function deleteWorkoutDay(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const programId = str(formData, "program_id");
  const weekday = intOrNull(formData, "weekday");

  if (programId && weekday !== null) {
    await supabase.from("program_exercise").delete().eq("user_id", user.id).eq("program_id", programId).eq("weekday", weekday);
    const { error } = await supabase
      .from("program_workout")
      .delete()
      .eq("user_id", user.id)
      .eq("program_id", programId)
      .eq("weekday", weekday);
    if (error) redirect(withError(back, `요일 계획 삭제 실패: ${friendlyError(error.message)}`));
  }

  revalidatePath("/programs");
  redirect(back);
}

export async function addProgramExercise(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const programId = str(formData, "program_id");
  const weekday = intOrNull(formData, "weekday");
  const name = str(formData, "exercise_name");

  if (!programId || weekday === null) redirect(withError(back, "프로그램과 요일을 선택해 주세요."));
  if (!name) redirect(withError(back, "종목 이름을 입력해 주세요."));

  const { data: last } = await supabase
    .from("program_exercise")
    .select("exercise_order")
    .eq("user_id", user.id)
    .eq("program_id", programId)
    .eq("weekday", weekday)
    .order("exercise_order", { ascending: false })
    .limit(1);

  const nextOrder = last && last.length > 0 ? Number(last[0].exercise_order ?? 0) + 1 : 1;
  const id = `${programId}-W${weekday}-E${nextOrder}-${Math.floor(Math.random() * 900 + 100)}`;

  const { error } = await supabase.from("program_exercise").insert({
    id,
    user_id: user.id,
    program_id: programId,
    weekday,
    exercise_order: nextOrder,
    exercise_name: name,
    body_part: str(formData, "body_part") ? pick(formData, "body_part", BODY_PARTS, "가슴") : null,
    target_sets: intOrNull(formData, "target_sets"),
    target_reps: intOrNull(formData, "target_reps"),
    target_weight_kg: numOrNull(formData, "target_weight_kg"),
    target_duration_min: intOrNull(formData, "target_duration_min"),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `종목 저장 실패: ${friendlyError(error.message)}`));

  revalidatePath("/programs");
  redirect(back);
}

export async function deleteProgramExercise(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=plan");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("program_exercise").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `종목 삭제 실패: ${friendlyError(error.message)}`));
  }
  revalidatePath("/programs");
  redirect(back);
}

export async function addMealRule(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=diet");
  const programId = str(formData, "program_id");
  const foodName = str(formData, "food_name");

  if (!programId) redirect(withError(back, "프로그램을 먼저 선택해 주세요."));
  if (!foodName) redirect(withError(back, "식단 내용을 입력해 주세요."));

  const { count } = await supabase
    .from("program_meal_rule")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("program_id", programId);

  const index = (count ?? 0) + 1;
  const id = `${programId}-M${index}-${Math.floor(Math.random() * 900 + 100)}`;

  const { error } = await supabase.from("program_meal_rule").insert({
    id,
    user_id: user.id,
    program_id: programId,
    meal_type: pick(formData, "meal_type", MEAL_TYPES, "아침"),
    food_name: foodName,
    calories_kcal: numOrNull(formData, "calories_kcal"),
    carbs_g: numOrNull(formData, "carbs_g"),
    protein_g: numOrNull(formData, "protein_g"),
    fat_g: numOrNull(formData, "fat_g"),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `식단 규칙 저장 실패: ${friendlyError(error.message)}`));

  revalidatePath("/programs");
  redirect(back);
}

export async function deleteMealRule(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=diet");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("program_meal_rule").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `식단 규칙 삭제 실패: ${friendlyError(error.message)}`));
  }
  revalidatePath("/programs");
  redirect(back);
}

/** 오늘 요일의 계획을 운동 기록(세션 + 세트)으로 불러온다. */
export async function loadTodayWorkout(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=today");
  const programId = str(formData, "program_id");
  const today = todayKST();
  const weekday = weekdayOf(today);

  if (!programId) redirect(withError(back, "프로그램을 선택해 주세요."));

  const { data: programData } = await supabase
    .from("program")
    .select("*")
    .eq("user_id", user.id)
    .eq("id", programId)
    .maybeSingle();
  const program = programData as Program | null;
  if (!program) redirect(withError(back, "프로그램을 찾을 수 없습니다."));

  const { data: workoutData } = await supabase
    .from("program_workout")
    .select("*")
    .eq("user_id", user.id)
    .eq("program_id", programId)
    .eq("weekday", weekday)
    .maybeSingle();
  const workout = workoutData as ProgramWorkout | null;
  if (!workout) {
    redirect(withError(back, `오늘(${weekdayLabel(weekday)})은 이 프로그램에 운동 계획이 없는 날입니다.`));
  }

  const { data: existing } = await supabase
    .from("workout_session")
    .select("session_id")
    .eq("user_id", user.id)
    .eq("date", today)
    .eq("title", workout.title)
    .limit(1);
  if (existing && existing.length > 0) {
    redirect(withError(back, "오늘 이 프로그램의 운동이 이미 기록에 있습니다. 운동 기록에서 이어서 채우세요."));
  }

  const { data: exerciseData } = await supabase
    .from("program_exercise")
    .select("*")
    .eq("user_id", user.id)
    .eq("program_id", programId)
    .eq("weekday", weekday)
    .order("exercise_order", { ascending: true });

  const result = await insertWithGeneratedId(supabase, "workout_session", "session_id", "WO", today, {
    user_id: user.id,
    date: today,
    category: workout.category,
    title: workout.title,
    duration_min: workout.duration_min,
    memo: `[프로그램] ${program.name}${workout.note ? ` · ${workout.note}` : ""}`,
  });

  if (result.error || !result.id) {
    redirect(withError(back, `운동 불러오기 실패: ${friendlyError(result.error?.message ?? "알 수 없는 오류")}`));
  }

  const exercises = (exerciseData ?? []) as {
    exercise_order: number;
    exercise_name: string;
    body_part: string | null;
    target_sets: number | null;
    target_reps: number | null;
    target_weight_kg: number | string | null;
    target_duration_min: number | null;
  }[];

  const setRows = exercises.flatMap((exercise) => {
    const sets = Math.min(Math.max(exercise.target_sets ?? 1, 1), 10);
    return Array.from({ length: sets }, (_, i) => ({
      id: `${result.id}-E${exercise.exercise_order}S${i + 1}`,
      user_id: user.id,
      session_id: result.id as string,
      exercise_order: exercise.exercise_order,
      exercise_name: exercise.exercise_name,
      body_part: exercise.body_part,
      set_number: i + 1,
      weight_kg: num(exercise.target_weight_kg),
      reps: exercise.target_reps,
      duration_sec: exercise.target_duration_min ? exercise.target_duration_min * 60 : null,
    }));
  });

  if (setRows.length > 0) {
    const { error: setError } = await supabase.from("workout_set").insert(setRows);
    if (setError) {
      // 세트를 못 넣었으면 빈 세션만 남기지 않는다.
      await supabase.from("workout_session").delete().eq("user_id", user.id).eq("session_id", result.id);
      redirect(withError(back, `운동 상세 저장 실패: ${friendlyError(setError.message)}`));
    }
  }

  revalidatePath("/");
  revalidatePath("/programs");
  revalidatePath("/workouts");
  redirect(`/workouts/${result.id}`);
}

/** 오늘의 식단 규칙을 섭취 계획으로 불러온다 (실제 섭취 기록과는 구분). */
export async function loadTodayMeals(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/programs?tab=today");
  const programId = str(formData, "program_id");
  const today = todayKST();

  if (!programId) redirect(withError(back, "프로그램을 선택해 주세요."));

  const { data: programData } = await supabase
    .from("program")
    .select("*")
    .eq("user_id", user.id)
    .eq("id", programId)
    .maybeSingle();
  const program = programData as Program | null;
  if (!program) redirect(withError(back, "프로그램을 찾을 수 없습니다."));

  const { data: ruleData } = await supabase
    .from("program_meal_rule")
    .select("*")
    .eq("user_id", user.id)
    .eq("program_id", programId)
    .order("created_at", { ascending: true });
  const rules = (ruleData ?? []) as ProgramMealRule[];

  if (rules.length === 0) {
    redirect(withError(back, "이 프로그램에는 식단 규칙이 없습니다. 식단 탭에서 먼저 추가해 주세요."));
  }

  const { data: existing } = await supabase
    .from("intake_plan")
    .select("id")
    .eq("user_id", user.id)
    .eq("target_date", today)
    .like("memo", `[프로그램] ${program.name}%`)
    .limit(1);
  if (existing && existing.length > 0) {
    redirect(withError(back, "오늘 섭취 계획에 이미 이 프로그램의 식단이 들어 있습니다."));
  }

  const base = await nextRecordId(supabase, "intake_plan", "id", "PLAN", today);
  const baseNumber = Number(base.split("-").pop() ?? "1") || 1;
  const compact = compactDate(today);

  const rows = rules.map((rule, index) => ({
    id: `PLAN-${compact}-${String(baseNumber + index).padStart(3, "0")}`,
    user_id: user.id,
    target_date: today,
    meal_type: rule.meal_type,
    food_name: rule.food_name,
    calories_kcal: rule.calories_kcal,
    carbs_g: rule.carbs_g,
    protein_g: rule.protein_g,
    fat_g: rule.fat_g,
    status: "예정",
    memo: `[프로그램] ${program.name}${rule.memo ? ` · ${rule.memo}` : ""}`,
  }));

  let { error } = await supabase.from("intake_plan").insert(rows);
  if (error?.code === "23505") {
    const offset = Math.floor(Math.random() * 500) + 300;
    const retry = await supabase
      .from("intake_plan")
      .insert(rows.map((row, index) => ({ ...row, id: `PLAN-${compact}-${String(offset + index).padStart(3, "0")}` })));
    error = retry.error;
  }

  if (error) redirect(withError(back, `식단 불러오기 실패: ${friendlyError(error.message)}`));

  revalidatePath("/");
  revalidatePath("/programs");
  revalidatePath("/meals");
  redirect("/meals?tab=plan");
}
