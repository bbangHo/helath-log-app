"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authed, insertWithGeneratedId, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, dateValue, intOrNull, numOrNull, pick, str, strOrNull, timeOrNull } from "@/lib/form";
import { MEAL_TYPES, INTAKE_STATUSES } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export async function addMeal(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals");
  const date = dateValue(formData, "date") || todayKST();
  const foodName = str(formData, "food_name");

  if (!foodName) redirect(withError(back, "음식 이름을 입력해 주세요."));

  const { error } = await insertWithGeneratedId(supabase, "meal_log", "id", "MEAL", date, {
    user_id: user.id,
    date,
    time: timeOrNull(formData, "time"),
    meal_type: pick(formData, "meal_type", MEAL_TYPES, "아침"),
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

  if (error) redirect(withError(back, `식단 저장 실패: ${error.message}`));

  revalidatePath("/");
  revalidatePath("/meals");
  redirect(back);
}

export async function deleteMeal(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("meal_log").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `식단 삭제 실패: ${error.message}`));
  }
  revalidatePath("/");
  revalidatePath("/meals");
  redirect(back);
}

export async function addIntakePlan(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const date = dateValue(formData, "target_date") || todayKST();
  const foodName = str(formData, "food_name");

  if (!foodName) redirect(withError(back, "음식 이름을 입력해 주세요."));

  const { error } = await insertWithGeneratedId(supabase, "intake_plan", "id", "PLAN", date, {
    user_id: user.id,
    target_date: date,
    meal_type: pick(formData, "meal_type", MEAL_TYPES, "아침"),
    food_name: foodName,
    calories_kcal: numOrNull(formData, "calories_kcal"),
    carbs_g: numOrNull(formData, "carbs_g"),
    protein_g: numOrNull(formData, "protein_g"),
    fat_g: numOrNull(formData, "fat_g"),
    status: pick(formData, "status", INTAKE_STATUSES, "예정"),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `섭취 계획 저장 실패: ${error.message}`));

  revalidatePath("/meals");
  redirect(back);
}

export async function updateIntakePlanStatus(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const id = str(formData, "id");
  const status = pick(formData, "status", INTAKE_STATUSES, "예정");
  if (id) {
    await supabase
      .from("intake_plan")
      .update({ status })
      .eq("user_id", user.id)
      .eq("id", id);
  }
  revalidatePath("/meals");
  redirect(back);
}

export async function deleteIntakePlan(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/meals?tab=plan");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("intake_plan").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `섭취 계획 삭제 실패: ${error.message}`));
  }
  revalidatePath("/meals");
  redirect(back);
}

export async function addWater(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/");
  const date = dateValue(formData, "date") || todayKST();
  const amount = intOrNull(formData, "amount_ml") ?? 250;

  const { error } = await insertWithGeneratedId(supabase, "water_log", "id", "WATER", date, {
    user_id: user.id,
    date,
    time: timeOrNull(formData, "time"),
    amount_ml: Math.max(1, Math.min(amount, 10000)),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `수분 기록 실패: ${error.message}`));

  revalidatePath("/");
  redirect(back);
}

export async function deleteWater(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/");
  const id = str(formData, "id");
  if (id) {
    await supabase.from("water_log").delete().eq("user_id", user.id).eq("id", id);
  }
  revalidatePath("/");
  redirect(back);
}

export async function toggleSupplementTaken(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/");
  const date = dateValue(formData, "date") || todayKST();
  const supplementId = str(formData, "supplement_id");
  const taken = boolValue(formData, "taken");

  if (supplementId) {
    if (taken) {
      await supabase.from("supplement_log").upsert(
        {
          id: `SUPL-${date.replace(/-/g, "")}-${supplementId.replace(/[^A-Za-z0-9]/g, "").slice(-6)}`,
          user_id: user.id,
          supplement_id: supplementId,
          date,
        },
        { onConflict: "user_id,supplement_id,date", ignoreDuplicates: true },
      );
    } else {
      await supabase
        .from("supplement_log")
        .delete()
        .eq("user_id", user.id)
        .eq("supplement_id", supplementId)
        .eq("date", date);
    }
  }

  revalidatePath("/");
  redirect(back);
}
