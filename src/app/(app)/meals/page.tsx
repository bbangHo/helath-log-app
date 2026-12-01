import Link from "next/link";
import {
  addIntakePlan,
  addMeal,
  deleteIntakePlan,
  deleteMeal,
  updateIntakePlanStatus,
} from "@/app/actions/logs";
import { DateNav } from "@/components/date-nav";
import {
  Badge,
  Card,
  CardTitle,
  DeleteButton,
  EmptyState,
  Field,
  ProgressBar,
  TabLink,
  buttonGhost,
  buttonPrimary,
  inputClass,
} from "@/components/ui";
import { summarizeMeals } from "@/lib/aggregate";
import { loadProfile } from "@/lib/queries";
import { requireSession } from "@/lib/session";
import {
  INTAKE_STATUSES,
  MEAL_TYPES,
  type IntakePlan,
  type MealLog,
} from "@/lib/types";
import { fmt, todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MealsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; tab?: string; error?: string }>;
}) {
  const { supabase, user } = await requireSession();
  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : todayKST();
  const tab = params.tab === "plan" ? "plan" : "log";
  const back = `/meals?date=${date}&tab=${tab}`;

  const { targets } = await loadProfile(supabase, user.id);

  const [mealRes, planRes] = await Promise.all([
    supabase
      .from("meal_log")
      .select("*")
      .eq("user_id", user.id)
      .eq("date", date)
      .order("time", { ascending: true, nullsFirst: true }),
    supabase
      .from("intake_plan")
      .select("*")
      .eq("user_id", user.id)
      .eq("target_date", date)
      .order("created_at", { ascending: true }),
  ]);

  const meals = (mealRes.data ?? []) as MealLog[];
  const plans = (planRes.data ?? []) as IntakePlan[];
  const totals = summarizeMeals(meals);
  const planCalories = plans.filter((p) => p.status !== "취소").reduce((acc, p) => acc + Number(p.calories_kcal ?? 0), 0);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">식단 & 섭취 계획</h1>
        <p className="mt-1 text-xs text-slate-500">실제 섭취는 식단 기록에, 예정된 식사는 섭취 계획에 남깁니다.</p>
      </header>

      <DateNav date={date} basePath="/meals" extraQuery={{ tab }} />

      <div className="flex gap-1 rounded-2xl bg-slate-100 p-1">
        <TabLink href={`/meals?date=${date}&tab=log`} active={tab === "log"}>
          식단 기록
        </TabLink>
        <TabLink href={`/meals?date=${date}&tab=plan`} active={tab === "plan"}>
          섭취 계획
        </TabLink>
      </div>

      {params.error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{params.error}</p>
      ) : null}

      {tab === "log" ? (
        <>
          <Card>
            <CardTitle title="섭취 합계" hint={meals.length === 0 ? "미기록" : `${meals.length}건`} />
            <div className="mb-3 flex items-end gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                {totals.calories === null ? "미기록" : fmt(totals.calories)}
              </span>
              <span className="pb-1 text-xs text-slate-400">
                {targets.calories_kcal?.value ? `/ ${fmt(targets.calories_kcal.value)} kcal` : "kcal"}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <ProgressBar label="탄수화물" value={totals.carbs} target={targets.carbs_g?.value ?? null} unit="g" tone="amber" />
              <ProgressBar label="단백질" value={totals.protein} target={targets.protein_g?.value ?? null} unit="g" tone="brand" />
              <ProgressBar label="지방" value={totals.fat} target={targets.fat_g?.value ?? null} unit="g" tone="violet" />
            </div>
          </Card>

          <Card>
            <details>
              <summary className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">식단 추가</span>
                <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
              </summary>
              <form action={addMeal} className="mt-4 space-y-3">
                <input type="hidden" name="redirect_to" value={back} />
                <input type="hidden" name="date" value={date} />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="식사 구분">
                    <select name="meal_type" className={inputClass} defaultValue="아침">
                      {MEAL_TYPES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="시간">
                    <input type="time" name="time" className={inputClass} />
                  </Field>
                  <Field label="음식 이름" className="col-span-2">
                    <input name="food_name" className={inputClass} placeholder="예: 현미밥 + 닭가슴살" required />
                  </Field>
                </div>
                <Field label="양/설명">
                  <input name="amount_desc" className={inputClass} placeholder="예: 1공기, 150g" />
                </Field>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="칼로리 (kcal)">
                    <input type="number" step="0.1" min="0" name="calories_kcal" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="탄수화물 (g)">
                    <input type="number" step="0.1" min="0" name="carbs_g" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="단백질 (g)">
                    <input type="number" step="0.1" min="0" name="protein_g" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="지방 (g)">
                    <input type="number" step="0.1" min="0" name="fat_g" className={inputClass} inputMode="decimal" />
                  </Field>
                </div>
                <details className="rounded-xl bg-slate-50 px-3 py-2">
                  <summary className="text-xs font-medium text-slate-500">상세 영양소 (선택)</summary>
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <Field label="당류 (g)">
                      <input type="number" step="0.1" min="0" name="sugar_g" className={inputClass} inputMode="decimal" />
                    </Field>
                    <Field label="나트륨 (mg)">
                      <input type="number" step="1" min="0" name="sodium_mg" className={inputClass} inputMode="numeric" />
                    </Field>
                    <Field label="식이섬유 (g)">
                      <input type="number" step="0.1" min="0" name="fiber_g" className={inputClass} inputMode="decimal" />
                    </Field>
                  </div>
                </details>
                <Field label="메모">
                  <input name="memo" className={inputClass} />
                </Field>
                <button type="submit" className={`${buttonPrimary} w-full`}>
                  저장
                </button>
              </form>
            </details>
          </Card>

          <Card>
            <CardTitle title="기록 목록" hint="영양소는 입력한 값만 표시합니다" />
            {meals.length === 0 ? (
              <EmptyState>이 날짜의 식단 기록이 없습니다</EmptyState>
            ) : (
              <div className="space-y-4">
                {MEAL_TYPES.map((type) => {
                  const items = meals.filter((m) => m.meal_type === type);
                  if (items.length === 0) return null;
                  const groupTotal = summarizeMeals(items);
                  return (
                    <div key={type}>
                      <div className="mb-1.5 flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-slate-500">{type}</h3>
                        <span className="text-[11px] text-slate-400">
                          {groupTotal.calories === null ? "미기록" : `${fmt(groupTotal.calories)} kcal`}
                        </span>
                      </div>
                      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                        {items.map((m) => (
                          <li key={m.id} className="flex items-start justify-between gap-2 px-3 py-2.5">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-800">
                                {m.time ? <span className="mr-1.5 text-[11px] text-slate-400">{m.time.slice(0, 5)}</span> : null}
                                {m.food_name}
                                {m.amount_desc ? <span className="ml-1 text-[11px] text-slate-400">{m.amount_desc}</span> : null}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                {m.calories_kcal !== null ? `${fmt(Number(m.calories_kcal))}kcal` : "칼로리 미기록"}
                                {m.carbs_g !== null ? ` · 탄 ${fmt(Number(m.carbs_g))}g` : ""}
                                {m.protein_g !== null ? ` · 단 ${fmt(Number(m.protein_g))}g` : ""}
                                {m.fat_g !== null ? ` · 지 ${fmt(Number(m.fat_g))}g` : ""}
                              </p>
                              {m.memo ? <p className="mt-0.5 text-[11px] text-slate-400">{m.memo}</p> : null}
                            </div>
                            <form action={deleteMeal}>
                              <input type="hidden" name="id" value={m.id} />
                              <input type="hidden" name="redirect_to" value={back} />
                              <DeleteButton />
                            </form>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <Card>
            <details>
              <summary className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">섭취 계획 추가</span>
                <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
              </summary>
              <form action={addIntakePlan} className="mt-4 space-y-3">
                <input type="hidden" name="target_date" value={date} />
                <input type="hidden" name="redirect_to" value={back} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="식사 구분">
                    <select name="meal_type" className={inputClass} defaultValue="아침">
                      {MEAL_TYPES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="상태">
                    <select name="status" className={inputClass} defaultValue="예정">
                      {INTAKE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="음식 이름">
                  <input name="food_name" className={inputClass} placeholder="예: 닭가슴살 샐러드" required />
                </Field>
                <div className="grid grid-cols-4 gap-2">
                  <Field label="kcal">
                    <input type="number" step="0.1" min="0" name="calories_kcal" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="탄 (g)">
                    <input type="number" step="0.1" min="0" name="carbs_g" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="단 (g)">
                    <input type="number" step="0.1" min="0" name="protein_g" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="지 (g)">
                    <input type="number" step="0.1" min="0" name="fat_g" className={inputClass} inputMode="decimal" />
                  </Field>
                </div>
                <Field label="메모">
                  <input name="memo" className={inputClass} />
                </Field>
                <button type="submit" className={`${buttonPrimary} w-full`}>
                  계획 저장
                </button>
              </form>
            </details>
          </Card>

          <Card>
            <CardTitle
              title="계획 목록"
              hint={`계획 ${fmt(planCalories)} kcal · 실제 섭취 통계에는 포함되지 않습니다`}
            />
            {plans.length === 0 ? (
              <EmptyState>이 날짜의 섭취 계획이 없습니다</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {plans.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                        <span className={`truncate ${p.status === "취소" ? "text-slate-400 line-through" : ""}`}>{p.food_name}</span>
                        <Badge tone={p.status === "완료" ? "brand" : p.status === "취소" ? "slate" : "sky"}>
                          {p.status}
                        </Badge>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {p.meal_type}
                        {p.calories_kcal !== null ? ` · ${fmt(Number(p.calories_kcal))}kcal` : ""}
                        {p.protein_g !== null ? ` · 단 ${fmt(Number(p.protein_g))}g` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {p.status !== "완료" ? (
                        <form action={updateIntakePlanStatus}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="status" value="완료" />
                          <input type="hidden" name="redirect_to" value={back} />
                          <button type="submit" className="rounded-lg px-2 py-1 text-[11px] font-medium text-brand-600 hover:bg-brand-50">
                            완료
                          </button>
                        </form>
                      ) : null}
                      {p.status !== "취소" ? (
                        <form action={updateIntakePlanStatus}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="status" value="취소" />
                          <input type="hidden" name="redirect_to" value={back} />
                          <button type="submit" className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-50">
                            취소
                          </button>
                        </form>
                      ) : null}
                      <form action={deleteIntakePlan}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="redirect_to" value={back} />
                        <DeleteButton />
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <div className="flex gap-2">
        <Link href={`/body?date=${date}`} className={`${buttonGhost} flex-1`}>
          체중·컨디션 기록
        </Link>
        <Link href={`/workouts?date=${date}`} className={`${buttonGhost} flex-1`}>
          운동 기록
        </Link>
      </div>
    </div>
  );
}
