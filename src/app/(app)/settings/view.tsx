"use client";

import Link from "next/link";
import { NutritionFields } from "@/components/nutrition-fields";
import { SubmitButton } from "@/components/submit-button";
import { WeightGuide } from "@/components/weight-guide";
import {
  Badge,
  Card,
  CardTitle,
  DeleteButton,
  EmptyState,
  Field,
  buttonGhost,
  inputClass,
} from "@/components/ui";
import type { FormAction } from "@/lib/action-types";
import type { ProfileMap, TargetMap } from "@/lib/queries";
import { profileNumber } from "@/lib/queries";
import { SUPPLEMENT_TIMINGS, type HealthPolicy, type Supplement } from "@/lib/types";
import { fmt } from "@/lib/utils";

export type SettingsData = {
  profile: ProfileMap;
  targets: TargetMap;
  supplements: Supplement[];
  policies: HealthPolicy[];
  /** 회원이면 이메일, 게스트면 null */
  email: string | null;
  savedLabel: string | null;
  error?: string | null;
};

export type SettingsActions = {
  saveProfile: FormAction;
  saveTargets: FormAction;
  addSupplement: FormAction;
  toggleSupplementActive: FormAction;
  deleteSupplement: FormAction;
  signOut?: FormAction;
};

const ACTIVITY_LEVELS = ["거의 없음", "가벼움", "보통", "높음", "매우 높음"];
const GOAL_TYPES = ["체중 감량", "체중 유지", "체중 증량"];

export function SettingsView({ data, actions }: { data: SettingsData; actions: SettingsActions }) {
  const { profile, targets, supplements, policies } = data;
  const back = "/settings";
  const isGuest = data.email === null;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">설정</h1>
        <p className="mt-1 text-xs text-slate-500">프로필 · 영양 목표 · 영양제 · 계정</p>
      </header>

      {data.savedLabel ? (
        <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">{data.savedLabel}</p>
      ) : null}
      {data.error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{data.error}</p> : null}

      <Card>
        <CardTitle title="건강 프로필" hint="키·체중·목표" />
        <form action={actions.saveProfile} className="space-y-3">
          <input type="hidden" name="redirect_to" value={back} />
          <input type="hidden" name="timezone" value="Asia/Seoul (KST)" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="성별">
              <select name="gender" className={inputClass} defaultValue={profile.gender ?? "남성"}>
                {["남성", "여성", "기타"].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="생년월일">
              <input type="date" name="birth_date" defaultValue={profile.birth_date ?? ""} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="키 (cm)">
              <input type="number" step="0.1" name="height_cm" defaultValue={profile.height_cm ?? ""} className={inputClass} inputMode="decimal" />
            </Field>
            <Field label="현재 체중 (kg)" hint="아침 공복·같은 조건">
              <input type="number" step="0.1" name="current_weight_kg" defaultValue={profile.current_weight_kg ?? ""} className={inputClass} inputMode="decimal" />
            </Field>
            <Field label="목표 체중 (kg)">
              <input type="number" step="0.1" name="target_weight_kg" defaultValue={profile.target_weight_kg ?? ""} className={inputClass} inputMode="decimal" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="목표 유형">
              <select name="goal_type" className={inputClass} defaultValue={profile.goal_type ?? "체중 감량"}>
                {GOAL_TYPES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="활동 수준">
              <select name="activity_level" className={inputClass} defaultValue={profile.activity_level ?? "가벼움"}>
                {ACTIVITY_LEVELS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <WeightGuide variant="inline" />
          <SubmitButton className="w-full" pendingLabel="저장 중…">
            프로필 저장
          </SubmitButton>
        </form>
      </Card>

      <Card>
        <CardTitle title="일일 영양 목표" hint="대시보드 진행률 기준 · 칼로리를 바꾸면 탄·단·지가 비율대로 따라갑니다" />
        <form action={actions.saveTargets} className="space-y-3">
          <input type="hidden" name="redirect_to" value={back} />
          <NutritionFields
            initial={{
              calories: targets.calories_kcal?.value ?? null,
              carbs: targets.carbs_g?.value ?? null,
              protein: targets.protein_g?.value ?? null,
              fat: targets.fat_g?.value ?? null,
              water: targets.water_ml?.value ?? null,
            }}
          />
          {targets.calories_kcal?.note ? (
            <p className="text-[11px] leading-relaxed text-slate-400">{targets.calories_kcal.note}</p>
          ) : null}
          <SubmitButton className="w-full" pendingLabel="저장 중…">
            영양 목표 저장
          </SubmitButton>
        </form>
      </Card>

      <Card>
        <CardTitle title="영양제" hint={`${supplements.filter((s) => s.is_active).length}개 활성`} />
        {supplements.length === 0 ? (
          <EmptyState>등록된 영양제가 없습니다</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {supplements.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                    <span className="truncate">{s.name}</span>
                    {s.is_active ? <Badge tone="brand">활성</Badge> : <Badge tone="slate">중지</Badge>}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {[s.dosage, s.timing, s.frequency, s.purpose].filter(Boolean).join(" · ") || "상세 정보 없음"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <form action={actions.toggleSupplementActive}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="is_active" value={s.is_active ? "false" : "true"} />
                    <input type="hidden" name="redirect_to" value={back} />
                    <button type="submit" className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-50">
                      {s.is_active ? "중지" : "활성"}
                    </button>
                  </form>
                  <form action={actions.deleteSupplement}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="redirect_to" value={back} />
                    <DeleteButton />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}

        <details className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
          <summary className="text-xs font-medium text-slate-600">+ 영양제 추가</summary>
          <form action={actions.addSupplement} className="mt-3 space-y-3">
            <input type="hidden" name="redirect_to" value={back} />
            <Field label="이름">
              <input name="name" className={inputClass} placeholder="예: 비타민 D" required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="용량">
                <input name="dosage" className={inputClass} placeholder="1일 1정" />
              </Field>
              <Field label="복용 시점">
                <select name="timing" className={inputClass} defaultValue="아침식후">
                  {SUPPLEMENT_TIMINGS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="주기">
                <input name="frequency" className={inputClass} placeholder="매일" />
              </Field>
              <Field label="목적">
                <input name="purpose" className={inputClass} />
              </Field>
            </div>
            <SubmitButton className="w-full" pendingLabel="추가 중…">
              추가
            </SubmitButton>
          </form>
        </details>
      </Card>

      <Card>
        <CardTitle title="운동·식단 관리 정책" hint="기록 규칙" />
        {policies.length === 0 ? (
          <EmptyState>등록된 정책이 없습니다</EmptyState>
        ) : (
          <ul className="space-y-2.5">
            {policies.map((p) => (
              <li key={p.id} className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  {p.rule_name}
                  <Badge tone={p.is_active ? "brand" : "slate"}>{p.is_active ? "적용" : "미적용"}</Badge>
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{p.rule_description}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle
          title="계정"
          hint={isGuest ? "게스트 모드 · 이 브라우저에만 저장됩니다" : "데이터는 계정별로 완전히 분리됩니다"}
        />
        {isGuest ? (
          <div className="space-y-3 rounded-xl bg-amber-50 px-3 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-amber-900">게스트 모드로 사용 중입니다</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
                지금 기록은 이 브라우저(localStorage)에만 저장되어, 브라우저 데이터를 지우면 사라집니다.
                로그인하거나 회원가입하면 그때까지의 기록을 그대로 계정(DB)으로 옮겨 드립니다.
              </p>
              <p className="mt-1 text-[11px] text-amber-800">
                현재 체중 {profileNumber(profile, "current_weight_kg") ? `${fmt(profileNumber(profile, "current_weight_kg")!, 1)}kg` : "미입력"}
              </p>
            </div>
            <Link href="/login" className="inline-flex w-full items-center justify-center rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              로그인 · 회원가입으로 저장하기
            </Link>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">{data.email}</p>
              <p className="text-[11px] text-slate-400">
                현재 체중 {profileNumber(profile, "current_weight_kg") ? `${fmt(profileNumber(profile, "current_weight_kg")!, 1)}kg` : "미입력"}
              </p>
            </div>
            {actions.signOut ? (
              <form action={actions.signOut}>
                <button type="submit" className={buttonGhost}>
                  로그아웃
                </button>
              </form>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  );
}
