"use server";

import { redirect } from "next/navigation";
import { authed, insertWithGeneratedId, parseOrRedirect, revalidateApp, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, dateValue, intOrNull, numOrNull, pick, str, strOrNull, timeOrNull } from "@/lib/form";
import { intakeStatusInput, intakePlanInput, mealLogInput, recordId, supplementTakenInput, waterLogInput } from "@/lib/schemas";
import { MEAL_TYPES, INTAKE_STATUSES } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export async function addMeal(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals");
  const date = dateValue(formData, "date") || todayKST();

  const input = parseOrRedirect(back, mealLogInput, {
    date,
    time: timeOrNull(formData, "time"),
    meal_type: pick(formData, "meal_type", MEAL_TYPES, "아침"),
    food_name: str(formData, "food_name"),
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

  const { error } = await insertWithGeneratedId(supabase, "meal_log", "id", "MEAL", date, {
    user_id: user.id,
    ...input,
  });

  if (error) redirect(withError(back, `식단 저장 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function deleteMeal(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase.from("meal_log").delete().eq("user_id", user.id).eq("id", id);
  if (error) redirect(withError(back, `식단 삭제 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function addIntakePlan(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const date = dateValue(formData, "target_date") || todayKST();

  const input = parseOrRedirect(back, intakePlanInput, {
    target_date: date,
    meal_type: pick(formData, "meal_type", MEAL_TYPES, "아침"),
    food_name: str(formData, "food_name"),
    calories_kcal: numOrNull(formData, "calories_kcal"),
    carbs_g: numOrNull(formData, "carbs_g"),
    protein_g: numOrNull(formData, "protein_g"),
    fat_g: numOrNull(formData, "fat_g"),
    status: pick(formData, "status", INTAKE_STATUSES, "예정"),
    memo: strOrNull(formData, "memo"),
  });

  const { error } = await insertWithGeneratedId(supabase, "intake_plan", "id", "PLAN", date, {
    user_id: user.id,
    ...input,
  });

  if (error) redirect(withError(back, `섭취 계획 저장 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function updateIntakePlanStatus(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const input = parseOrRedirect(back, intakeStatusInput, {
    id: str(formData, "id"),
    status: pick(formData, "status", INTAKE_STATUSES, "예정"),
  });

  const { error } = await supabase
    .from("intake_plan")
    .update({ status: input.status })
    .eq("user_id", user.id)
    .eq("id", input.id);
  if (error) redirect(withError(back, `섭취 계획 변경 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function deleteIntakePlan(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase.from("intake_plan").delete().eq("user_id", user.id).eq("id", id);
  if (error) redirect(withError(back, `섭취 계획 삭제 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function addWater(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/");
  const date = dateValue(formData, "date") || todayKST();

  const input = parseOrRedirect(back, waterLogInput, {
    date,
    time: timeOrNull(formData, "time"),
    amount_ml: intOrNull(formData, "amount_ml") ?? 250,
    memo: strOrNull(formData, "memo"),
  });

  const { error } = await insertWithGeneratedId(supabase, "water_log", "id", "WATER", date, {
    user_id: user.id,
    ...input,
  });

  if (error) redirect(withError(back, `수분 기록 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function deleteWater(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase.from("water_log").delete().eq("user_id", user.id).eq("id", id);
  if (error) redirect(withError(back, `수분 삭제 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function toggleSupplementTaken(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/");
  const taken = boolValue(formData, "taken");

  const input = parseOrRedirect(back, supplementTakenInput, {
    supplement_id: str(formData, "supplement_id"),
    date: dateValue(formData, "date") || todayKST(),
  });

  if (taken) {
    const { error } = await supabase.from("supplement_log").upsert(
      {
        id: `SUPL-${input.date.replace(/-/g, "")}-${input.supplement_id.replace(/[^A-Za-z0-9]/g, "").slice(-6)}`,
        user_id: user.id,
        supplement_id: input.supplement_id,
        date: input.date,
      },
      { onConflict: "user_id,supplement_id,date", ignoreDuplicates: true },
    );
    if (error) redirect(withError(back, `영양제 기록 실패: ${error.message}`));
  } else {
    const { error } = await supabase
      .from("supplement_log")
      .delete()
      .eq("user_id", user.id)
      .eq("supplement_id", input.supplement_id)
      .eq("date", input.date);
    if (error) redirect(withError(back, `영양제 기록 삭제 실패: ${error.message}`));
  }

  revalidateApp();
  redirect(back);
}
