"use server";

import { redirect } from "next/navigation";
import { authed, parseOrRedirect, revalidateApp, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, dateValue, numOrNull, pick, str, strOrNull } from "@/lib/form";
import { parsePayload, profileInput, recordId, supplementInput, targetInput } from "@/lib/schemas";
import { DEFAULT_POLICIES, PROFILE_KEYS, TARGET_KEYS } from "@/lib/settings-keys";
import { SUPPLEMENT_TIMINGS } from "@/lib/types";

/** `?saved=` 같은 안내용 쿼리를 기존 쿼리를 해치지 않고 붙인다. */
function withSaved(path: string, key: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}saved=${encodeURIComponent(key)}`;
}

/** 프로필 폼 → 검증 가능한 값 묶음 */
function readProfileForm(formData: FormData) {
  return {
    gender: strOrNull(formData, "gender"),
    birth_date: dateValue(formData, "birth_date") || null,
    timezone: strOrNull(formData, "timezone"),
    height_cm: numOrNull(formData, "height_cm"),
    current_weight_kg: numOrNull(formData, "current_weight_kg"),
    target_weight_kg: numOrNull(formData, "target_weight_kg"),
    goal_type: strOrNull(formData, "goal_type"),
    activity_level: strOrNull(formData, "activity_level"),
  };
}

/** 영양 목표 폼 → 검증 가능한 값 묶음 */
function readTargetForm(formData: FormData) {
  return {
    calories_kcal: numOrNull(formData, "calories_kcal"),
    carbs_g: numOrNull(formData, "carbs_g"),
    protein_g: numOrNull(formData, "protein_g"),
    fat_g: numOrNull(formData, "fat_g"),
    water_ml: numOrNull(formData, "water_ml"),
  };
}

export async function saveProfile(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");

  const input = parseOrRedirect(back, profileInput, readProfileForm(formData));
  const nowIso = new Date().toISOString();

  const rows = PROFILE_KEYS.map((key) => {
    const value = input[key];
    return {
      user_id: user.id,
      key,
      value: value === null || value === undefined ? null : String(value),
      unit: key === "height_cm" ? "cm" : key === "current_weight_kg" || key === "target_weight_kg" ? "kg" : null,
      updated_at: nowIso,
    };
  });

  const { error } = await supabase.from("health_profile").upsert(rows, { onConflict: "user_id,key" });
  if (error) redirect(withError(back, `프로필 저장 실패: ${error.message}`));

  revalidateApp();
  redirect(withSaved(back, "profile"));
}

export async function saveTargets(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");

  const input = parseOrRedirect(back, targetInput, readTargetForm(formData));
  const nowIso = new Date().toISOString();

  const rows = TARGET_KEYS.map(({ key, unit }) => ({
    user_id: user.id,
    key,
    target_value: input[key],
    unit,
    min_value: null,
    max_value: null,
    updated_at: nowIso,
  }));

  const { error } = await supabase.from("nutrition_target").upsert(rows, {
    onConflict: "user_id,key",
  });
  if (error) redirect(withError(back, `영양 목표 저장 실패: ${error.message}`));

  revalidateApp();
  redirect(withSaved(back, "targets"));
}

export async function addSupplement(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");

  const input = parseOrRedirect(back, supplementInput, {
    name: str(formData, "name"),
    dosage: strOrNull(formData, "dosage"),
    timing: str(formData, "timing") ? pick(formData, "timing", SUPPLEMENT_TIMINGS, "아침식후") : null,
    frequency: strOrNull(formData, "frequency"),
    purpose: strOrNull(formData, "purpose"),
    memo: strOrNull(formData, "memo"),
  });

  const payload = { user_id: user.id, ...input, is_active: true };

  // 영양제는 날짜와 무관하게 SUP-001, SUP-002 … 로 채번한다.
  const { count } = await supabase
    .from("supplement")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  const id = `SUP-${String((count ?? 0) + 1).padStart(3, "0")}`;
  let { error } = await supabase.from("supplement").insert({ ...payload, id });

  if (error?.code === "23505") {
    const alt = `SUP-${String(Math.floor(Math.random() * 900) + 100)}`;
    const retry = await supabase.from("supplement").insert({ ...payload, id: alt });
    error = retry.error;
  }

  if (error) redirect(withError(back, `영양제 저장 실패: ${error.message}`));

  revalidateApp();
  redirect(withSaved(back, "supplement"));
}

export async function toggleSupplementActive(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase
    .from("supplement")
    .update({ is_active: boolValue(formData, "is_active") })
    .eq("user_id", user.id)
    .eq("id", id);
  if (error) redirect(withError(back, `영양제 변경 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export async function deleteSupplement(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const id = parseOrRedirect(back, recordId, str(formData, "id"));

  const { error } = await supabase.from("supplement").delete().eq("user_id", user.id).eq("id", id);
  if (error) redirect(withError(back, `영양제 삭제 실패: ${error.message}`));

  revalidateApp();
  redirect(back);
}

export type OnboardingState = { error?: string };

export async function completeOnboarding(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const { supabase, user } = await authed();
  const nowIso = new Date().toISOString();

  const profileResult = parsePayload(profileInput, {
    ...readProfileForm(formData),
    timezone: "Asia/Seoul (KST)",
  });
  const targetResult = parsePayload(targetInput, readTargetForm(formData));

  // 온보딩은 페이지를 벗어나지 않고 오류를 보여 주므로 redirect 대신 상태로 돌려준다.
  if (!profileResult.ok) return { error: profileResult.message };
  if (!targetResult.ok) return { error: targetResult.message };

  const profileRows = PROFILE_KEYS.map((key) => {
    const value = profileResult.data[key];
    return {
      user_id: user.id,
      key,
      value: value === null || value === undefined ? null : String(value),
      unit: key === "height_cm" ? "cm" : key === "current_weight_kg" || key === "target_weight_kg" ? "kg" : null,
      updated_at: nowIso,
      note: key === "timezone" ? "모든 기록의 기준 시간대" : null,
    };
  });

  const targetRows = TARGET_KEYS.map(({ key, unit }) => ({
    user_id: user.id,
    key,
    target_value: targetResult.data[key],
    unit,
    min_value: null,
    max_value: null,
    updated_at: nowIso,
  }));

  const policyRows = DEFAULT_POLICIES.map(([id, category, ruleName, description]) => ({
    id,
    user_id: user.id,
    category,
    rule_name: ruleName,
    rule_description: description,
    is_active: true,
  }));

  // 세 저장은 서로 독립이다. 순서대로 기다리지 않고 한 번에 보내 저장 시간을 줄인다.
  // 정책은 이미 있으면 건드리지 않으므로(ignoreDuplicates) 사용자가 고친 내용이 유지된다.
  const [profileRes, targetRes, policyRes] = await Promise.all([
    supabase.from("health_profile").upsert(profileRows, { onConflict: "user_id,key" }),
    supabase.from("nutrition_target").upsert(targetRows, { onConflict: "user_id,key" }),
    supabase.from("health_policy").upsert(policyRows, { onConflict: "user_id,id", ignoreDuplicates: true }),
  ]);

  const failures = [
    profileRes.error ? `프로필: ${profileRes.error.message}` : null,
    targetRes.error ? `영양 목표: ${targetRes.error.message}` : null,
    policyRes.error ? `관리 정책: ${policyRes.error.message}` : null,
  ].filter((msg): msg is string => msg !== null);

  if (failures.length > 0) {
    return { error: `저장하지 못했습니다. 잠시 후 다시 시도해 주세요. (${failures.join(" / ")})` };
  }

  revalidateApp();
  redirect("/?welcome=1");
}
