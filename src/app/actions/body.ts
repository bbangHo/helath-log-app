"use server";

import { redirect } from "next/navigation";
import { authed, insertWithGeneratedId, parseOrRedirect, revalidateApp, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, dateValue, intOrNull, numOrNull, pick, str, strOrNull, timeOrNull } from "@/lib/form";
import { conditionLogInput, recordId, weightLogInput } from "@/lib/schemas";
import { WEIGHT_CONDITIONS } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export async function addWeight(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const date = dateValue(formData, "date") || todayKST();

  const input = parseOrRedirect(back, weightLogInput, {
    date,
    time: timeOrNull(formData, "time"),
    weight_kg: numOrNull(formData, "weight_kg"),
    is_measured: boolValue(formData, "is_measured"),
    condition: pick(formData, "condition", WEIGHT_CONDITIONS, "기타"),
    body_fat_pct: numOrNull(formData, "body_fat_pct"),
    muscle_mass_kg: numOrNull(formData, "muscle_mass_kg"),
    memo: strOrNull(formData, "memo"),
  });

  const { error } = await insertWithGeneratedId(supabase, "weight_log", "id", "WT", date, {
    user_id: user.id,
    ...input,
  });

  if (error) redirect(withError(back, `체중 저장 실패: ${error.message}`));

  // 실측 체중이면 프로필의 현재 체중도 함께 갱신한다.
  if (input.is_measured) {
    await supabase.from("health_profile").upsert(
      {
        user_id: user.id,
        key: "current_weight_kg",
        value: String(input.weight_kg),
        unit: "kg",
        updated_at: new Date().toISOString(),
        note: `${date} 실측 기준 자동 반영`,
      },
      { onConflict: "user_id,key" },
    );
  }

  revalidateApp();
  redirect(back);
}

export async function deleteWeight(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase.from("weight_log").delete().eq("user_id", user.id).eq("id", id);
  if (error) redirect(withError(back, `체중 기록 삭제 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function addCondition(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const date = dateValue(formData, "date") || todayKST();

  const input = parseOrRedirect(back, conditionLogInput, {
    date,
    sleep_hours: numOrNull(formData, "sleep_hours"),
    sleep_quality: intOrNull(formData, "sleep_quality"),
    energy_level: intOrNull(formData, "energy_level"),
    fatigue_level: intOrNull(formData, "fatigue_level"),
    soreness: strOrNull(formData, "soreness"),
    digestion_bowel: strOrNull(formData, "digestion_bowel"),
    memo: strOrNull(formData, "memo"),
  });

  const { error } = await insertWithGeneratedId(supabase, "condition_log", "id", "CD", date, {
    user_id: user.id,
    ...input,
  });

  if (error) redirect(withError(back, `컨디션 저장 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function deleteCondition(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/body");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase.from("condition_log").delete().eq("user_id", user.id).eq("id", id);
  if (error) redirect(withError(back, `컨디션 기록 삭제 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}
