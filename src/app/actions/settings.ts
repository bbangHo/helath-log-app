"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authed, safePath, withError } from "@/lib/actions-helpers";
import { boolValue, str, strOrNull } from "@/lib/form";

const PROFILE_KEYS = [
  "gender",
  "birth_date",
  "timezone",
  "height_cm",
  "current_weight_kg",
  "target_weight_kg",
  "goal_type",
  "activity_level",
] as const;

const TARGET_KEYS = [
  { key: "calories_kcal", unit: "kcal" },
  { key: "carbs_g", unit: "g" },
  { key: "protein_g", unit: "g" },
  { key: "fat_g", unit: "g" },
  { key: "water_ml", unit: "ml" },
] as const;

const DEFAULT_POLICIES = [
  ["POLICY-001", "데이터 처리", "미기록 기간 영양소 공란 처리", "식단을 기록하지 않은 날짜의 영양소 값은 0으로 채우지 않고 공란으로 유지한다. 평균 계산 시 미기록일은 분모에서 제외한다."],
  ["POLICY-002", "통계 집계", "섭취 계획 실제 통계 제외", "섭취 계획의 데이터는 종합 대시보드·주간 리포트·월간 리포트의 실제 섭취 통계(칼로리·탄수화물·단백질·지방) 집계에서 제외한다."],
  ["POLICY-003", "데이터 품질", "체중 측정 조건 분리", "체중은 실측(is_measured=TRUE)과 추정(FALSE)을 구분해 기록하고, 공복/식후/운동후/취침전/기타 측정 조건(condition)을 필수로 남긴다. 통계의 '최근 체중'은 실측만 사용한다."],
  ["POLICY-004", "데이터 구조", "운동 기록-상세 1:N 구조", "운동 상세는 session_id로 운동 기록에 연결되는 1:N 구조로 저장한다. 세션 1건에 여러 운동과 세트가 속한다."],
  ["POLICY-005", "시간 기준", "모든 날짜·시각 KST 기준 ISO 형식", "모든 날짜와 시각은 한국 시간(Asia/Seoul, KST) 기준으로 기록하며, 날짜는 YYYY-MM-DD, 시각은 HH:MM 형식을 따른다."],
  ["POLICY-006", "데이터 품질", "기록 ID 채번 규칙", "원본 기록의 PK는 {접두어}-YYYYMMDD-NNN 형식으로 채번한다."],
  ["POLICY-007", "데이터 구조", "created_at 기록", "모든 원본 기록의 created_at에는 기록을 만든 시각을 저장한다. DB 기본값으로 자동 생성한다."],
] as const;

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
