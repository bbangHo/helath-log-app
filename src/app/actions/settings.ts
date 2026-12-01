"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authed, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, str, strOrNull } from "@/lib/form";
import { DEFAULT_POLICIES, PROFILE_KEYS, TARGET_KEYS } from "@/lib/settings-keys";

export async function saveProfile(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");

  const rows = PROFILE_KEYS.map((key) => ({
    user_id: user.id,
    key,
    value: strOrNull(formData, key),
    unit:
      key === "height_cm"
        ? "cm"
        : key === "current_weight_kg" || key === "target_weight_kg"
          ? "kg"
          : null,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase.from("health_profile").upsert(rows, { onConflict: "user_id,key" });
  if (error) redirect(withError(back, `프로필 저장 실패: ${error.message}`));

  revalidatePath("/settings");
  revalidatePath("/");
  redirect(`${back}?saved=profile`);
}

export async function saveTargets(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");

  const rows = TARGET_KEYS.map(({ key, unit }) => {
    const value = str(formData, key).replace(/,/g, "");
    return {
      user_id: user.id,
      key,
      target_value: value === "" ? null : Number(value),
      unit,
      min_value: null,
      max_value: null,
      updated_at: new Date().toISOString(),
    };
  });

  const { error } = await supabase.from("nutrition_target").upsert(rows, {
    onConflict: "user_id,key",
  });
  if (error) redirect(withError(back, `영양 목표 저장 실패: ${error.message}`));

  revalidatePath("/settings");
  revalidatePath("/");
  redirect(`${back}?saved=targets`);
}

export async function addSupplement(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const name = str(formData, "name");

  if (!name) redirect(withError(back, "영양제 이름을 입력해 주세요."));

  const payload = {
    user_id: user.id,
    name,
    dosage: strOrNull(formData, "dosage"),
    timing: (str(formData, "timing") || null) as string | null,
    frequency: strOrNull(formData, "frequency"),
    is_active: true,
    purpose: strOrNull(formData, "purpose"),
    memo: strOrNull(formData, "memo"),
  };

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

  revalidatePath("/settings");
  revalidatePath("/");
  redirect(`${back}?saved=supplement`);
}

export async function toggleSupplementActive(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const id = str(formData, "id");
  if (id) {
    await supabase
      .from("supplement")
      .update({ is_active: boolValue(formData, "is_active") })
      .eq("user_id", user.id)
      .eq("id", id);
  }
  revalidatePath("/settings");
  revalidatePath("/");
  redirect(back);
}

export async function deleteSupplement(formData: FormData) {
  const { supabase, user } = await authed();
  const back = safePath(str(formData, "redirect_to"), "/settings");
  const id = str(formData, "id");
  if (id) {
    const { error } = await supabase.from("supplement").delete().eq("user_id", user.id).eq("id", id);
    if (error) redirect(withError(back, `영양제 삭제 실패: ${error.message}`));
  }
  revalidatePath("/settings");
  revalidatePath("/");
  redirect(back);
}

export type OnboardingState = { error?: string };

export async function completeOnboarding(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const { supabase, user } = await authed();
  const nowIso = new Date().toISOString();

  const profileRows = PROFILE_KEYS.map((key) => ({
    user_id: user.id,
    key,
    value: key === "timezone" ? "Asia/Seoul (KST)" : strOrNull(formData, key),
    unit:
      key === "height_cm"
        ? "cm"
        : key === "current_weight_kg" || key === "target_weight_kg"
          ? "kg"
          : null,
    updated_at: nowIso,
    note: key === "timezone" ? "모든 기록의 기준 시간대" : null,
  }));

  const targetRows = TARGET_KEYS.map(({ key, unit }) => {
    const raw = str(formData, key).replace(/,/g, "");
    return {
      user_id: user.id,
      key,
      target_value: raw === "" ? null : Number(raw),
      unit,
      min_value: null,
      max_value: null,
      updated_at: nowIso,
    };
  });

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
    supabase
      .from("health_policy")
      .upsert(policyRows, { onConflict: "user_id,id", ignoreDuplicates: true }),
  ]);

  const failures = [
    profileRes.error ? `프로필: ${profileRes.error.message}` : null,
    targetRes.error ? `영양 목표: ${targetRes.error.message}` : null,
    policyRes.error ? `관리 정책: ${policyRes.error.message}` : null,
  ].filter((msg): msg is string => msg !== null);

  if (failures.length > 0) {
    return { error: `저장하지 못했습니다. 잠시 후 다시 시도해 주세요. (${failures.join(" / ")})` };
  }

  revalidatePath("/");
  revalidatePath("/settings");
  redirect("/?welcome=1");
}
