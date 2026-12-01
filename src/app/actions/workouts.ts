"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authed, insertWithGeneratedId, safePath, withError } from "@/lib/actions-helpers";
import { dateValue, intOrNull, numOrNull, pick, str, strOrNull, timeOrNull } from "@/lib/form";
import { BODY_PARTS, WORKOUT_CATEGORIES } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export async function addWorkoutSession(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/workouts");
  const date = dateValue(formData, "date") || todayKST();
  const title = str(formData, "title");

  if (!title) redirect(withError(back, "운동 이름을 입력해 주세요."));

  const result = await insertWithGeneratedId(
    supabase,
    "workout_session",
    "session_id",
    "WO",
    date,
    {
      user_id: user.id,
      date,
      start_time: timeOrNull(formData, "start_time"),
      end_time: timeOrNull(formData, "end_time"),
      duration_min: intOrNull(formData, "duration_min"),
      category: pick(formData, "category", WORKOUT_CATEGORIES, "웨이트"),
      title,
      rpe: intOrNull(formData, "rpe"),
      estimated_kcal: numOrNull(formData, "estimated_kcal"),
      memo: strOrNull(formData, "memo"),
    },
  );

  if (result.error) redirect(withError(back, `운동 저장 실패: ${result.error.message}`));

  revalidatePath("/");
  revalidatePath("/workouts");
  redirect(result.id ? `/workouts/${result.id}` : back);
}

export async function deleteWorkoutSession(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/workouts");
  const sessionId = str(formData, "session_id");
  if (sessionId) {
    const { error } = await supabase
      .from("workout_session")
      .delete()
      .eq("user_id", user.id)
      .eq("session_id", sessionId);
    if (error) redirect(withError(back, `운동 삭제 실패: ${error.message}`));
  }
  revalidatePath("/");
  revalidatePath("/workouts");
  redirect(back);
}

export async function addWorkoutSet(formData: FormData) {
  const { supabase, user } = await authed();
  const sessionId = str(formData, "session_id");
  const back = safePath(str(formData, "redirect_to"), `/workouts/${sessionId}`);
  const exerciseName = str(formData, "exercise_name");

  if (!sessionId) redirect(withError("/workouts", "운동 세션을 찾을 수 없습니다."));
  if (!exerciseName) redirect(withError(back, "종목 이름을 입력해 주세요."));

  const { data: existing } = await supabase
    .from("workout_set")
    .select("exercise_order")
    .eq("user_id", user.id)
    .eq("session_id", sessionId)
    .order("exercise_order", { ascending: false })
    .limit(1);

  const nextOrder =
    existing && existing.length > 0 ? Number(existing[0].exercise_order ?? 0) + 1 : 1;

  const { error } = await insertWithGeneratedId(supabase, "workout_set", "id", "WOS", todayKST(), {
    user_id: user.id,
    session_id: sessionId,
    exercise_order: nextOrder,
    exercise_name: exerciseName,
    body_part: str(formData, "body_part") ? pick(formData, "body_part", BODY_PARTS, "가슴") : null,
    set_number: intOrNull(formData, "set_number"),
    weight_kg: numOrNull(formData, "weight_kg"),
    reps: intOrNull(formData, "reps"),
    duration_sec: intOrNull(formData, "duration_sec"),
    distance_km: numOrNull(formData, "distance_km"),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `운동 상세 저장 실패: ${error.message}`));

  revalidatePath("/workouts");
  revalidatePath(`/workouts/${sessionId}`);
  redirect(back);
}

export async function deleteWorkoutSet(formData: FormData) {
  const { supabase, user } = await authed();
  const sessionId = str(formData, "session_id");
  const back = safePath(str(formData, "redirect_to"), `/workouts/${sessionId}`);
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("workout_set").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `운동 상세 삭제 실패: ${error.message}`));
  }
  revalidatePath(`/workouts/${sessionId}`);
  redirect(back);
}
