"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authed, insertWithGeneratedId, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, dateValue, intOrNull, numOrNull, pick, str, strOrNull, timeOrNull } from "@/lib/form";
import { WEIGHT_CONDITIONS } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export async function addWeight(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const date = dateValue(formData, "date") || todayKST();
  const weight = numOrNull(formData, "weight_kg");

  if (weight === null || weight <= 0 || weight >= 500) {
    redirect(withError(back, "체중(kg)을 올바르게 입력해 주세요."));
  }

  const { error } = await insertWithGeneratedId(supabase, "weight_log", "id", "WT", date, {
    user_id: user.id,
    date,
    time: timeOrNull(formData, "time"),
    weight_kg: weight,
    is_measured: boolValue(formData, "is_measured"),
    condition: pick(formData, "condition", WEIGHT_CONDITIONS, "기타"),
    body_fat_pct: numOrNull(formData, "body_fat_pct"),
    muscle_mass_kg: numOrNull(formData, "muscle_mass_kg"),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `체중 저장 실패: ${error.message}`));

  // 실측 체중이면 프로필의 현재 체중도 함께 갱신한다.
  if (boolValue(formData, "is_measured")) {
    await supabase.from("health_profile").upsert(
      {
        user_id: user.id,
        key: "current_weight_kg",
        value: String(weight),
        unit: "kg",
        updated_at: new Date().toISOString(),
        note: `${date} 실측 기준 자동 반영`,
      },
      { onConflict: "user_id,key" },
    );
  }

  revalidatePath("/");
  revalidatePath("/body");
  redirect(back);
}

export async function deleteWeight(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("weight_log").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `체중 기록 삭제 실패: ${error.message}`));
  }
  revalidatePath("/");
  revalidatePath("/body");
  redirect(back);
}

export async function addCondition(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const date = dateValue(formData, "date") || todayKST();

  const { error } = await insertWithGeneratedId(supabase, "condition_log", "id", "CD", date, {
    user_id: user.id,
    date,
    sleep_hours: numOrNull(formData, "sleep_hours"),
    sleep_quality: intOrNull(formData, "sleep_quality"),
    energy_level: intOrNull(formData, "energy_level"),
    fatigue_level: intOrNull(formData, "fatigue_level"),
    soreness: strOrNull(formData, "soreness"),
    digestion_bowel: strOrNull(formData, "digestion_bowel"),
    memo: strOrNull(formData, "memo"),
  });

  if (error) redirect(withError(back, `컨디션 저장 실패: ${error.message}`));

  revalidatePath("/");
  revalidatePath("/body");
  redirect(back);
}

export async function deleteCondition(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("condition_log").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `컨디션 기록 삭제 실패: ${error.message}`));
  }
  revalidatePath("/");
  revalidatePath("/body");
  redirect(back);
}
