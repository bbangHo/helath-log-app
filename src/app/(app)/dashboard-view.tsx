import Link from "next/link";
import { cn } from "@/lib/cn";
import { WeightGuide } from "@/components/weight-guide";
import { WeightSparkline } from "@/components/weight-sparkline";
import { Badge, Card, CardTitle, EmptyState, ProgressBar, Stat, buttonGhost } from "@/components/ui";
import type { FormAction } from "@/lib/action-types";
import { summarizeMeals } from "@/lib/aggregate";
import { programDayNumber, weekdayLabel, weekdayOf } from "@/lib/programs";
import type { ProfileMap, TargetMap } from "@/lib/queries";
import { profileNumber } from "@/lib/queries";
import type {
  ConditionLog,
  MealLog,
  Program,
  Supplement,
  SupplementLog,
  WaterLog,
  WeightLog,
  WorkoutSession,
} from "@/lib/types";
import { formatDateKR, fmt, sum, todayKST } from "@/lib/utils";

export type DashboardData = {
  today: string;
  profile: ProfileMap;
  targets: TargetMap;
  hasProfile: boolean;
  meals: MealLog[];
  waters: WaterLog[];
  supplements: Supplement[];
  supplementLogs: SupplementLog[];
  /** 실측 체중, 최신순(최대 90건) */
  measuredWeightsDesc: WeightLog[];
  workouts: WorkoutSession[];
  condition: ConditionLog | null;
  activeProgram: Program | null;
  todayProgramWorkout: { id: string; title: string; category: string; duration_min: number | null } | null;
  error?: string | null;
  welcome?: boolean;
};

export type DashboardActions = {
  addWater: FormAction;
  toggleSupplementTaken: FormAction;
};

export function DashboardView({
  data,
  actions,
}: {
  data: DashboardData;
  actions: DashboardActions;
}) {
  const today = data.today || todayKST();
  const { profile, targets } = data;
  const meals = data.meals;
  const waters = data.waters;
  const totals = summarizeMeals(meals);
  const waterTotal = sum(waters.map((w) => w.amount_ml));
  const takenIds = new Set(data.supplementLogs.map((l) => l.supplement_id));

  const weightsDesc = data.measuredWeightsDesc;
  const weightsAsc = weightsDesc.slice().reverse();
  const recentWeights = weightsAsc.slice(-30).map((w) => ({ date: w.date, value: Number(w.weight_kg) }));
  const latestWeight = weightsDesc.length > 0 ? weightsDesc[0] : null;
  const firstWeight = weightsAsc.length > 0 ? weightsAsc[0] : null;
  const targetWeight = profileNumber(profile, "target_weight_kg");
  const startWeight = profileNumber(profile, "current_weight_kg");
  const targetCalories = targets.calories_kcal?.value ?? null;

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-brand-600">{formatDateKR(today)}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">오늘의 기록</h1>
        </div>
        <Link href="/settings" className="text-xs font-medium text-slate-400 hover:text-slate-600">
          설정 · 프로필 →
        </Link>
      </header>

      {data.error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{data.error}</p>
      ) : null}
      {data.welcome ? (
        <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
          환영합니다! 프로필과 목표가 저장되었습니다. 이제 기록을 시작해 보세요.
        </p>
      ) : null}
      {!data.hasProfile ? (
        <Link
          href="/onboarding"
          className="block rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800"
        >
          프로필과 영양 목표를 먼저 입력해 주세요 →
        </Link>
      ) : null}

      {data.activeProgram ? (
        <Card className="border-brand-100 bg-brand-50/60">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-brand-700">진행 중인 프로그램</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">{data.activeProgram.name}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {programDayNumber(data.activeProgram, today) ? `${programDayNumber(data.activeProgram, today)}일째 · ` : ""}
                {data.todayProgramWorkout
                  ? `${weekdayLabel(weekdayOf(today))}요일 · ${data.todayProgramWorkout.title}${data.todayProgramWorkout.duration_min ? ` (${data.todayProgramWorkout.duration_min}분)` : ""}`
                  : "오늘은 회복하는 날"}
              </p>
            </div>
            <Link href="/programs" className="shrink-0 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white">
              {data.todayProgramWorkout ? "오늘 운동 불러오기" : "프로그램 보기"}
            </Link>
          </div>
        </Card>
      ) : null}

      <Card>
        <CardTitle
          title="오늘의 섭취"
          hint={totals.count === 0 ? "아직 기록이 없는 날은 0이 아니라 미기록으로 표시합니다" : `${totals.count}건 기록`}
          action={
            <Link href="/meals" className={buttonGhost}>
              기록하기
            </Link>
          }
        />
        <div className="mb-4 flex items-end gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900">
            {totals.calories === null ? "—" : fmt(totals.calories)}
          </span>
          <span className="pb-1 text-sm text-slate-400">
            {targetCalories ? `/ ${fmt(targetCalories)} kcal` : "kcal"}
          </span>
          {totals.calories === null ? (
            <span className="pb-1.5 text-xs text-slate-400">미기록</span>
          ) : targetCalories ? (
            <span className="pb-1.5 text-xs text-slate-400">
              {totals.calories > targetCalories ? "목표 초과" : `${fmt(targetCalories - totals.calories)} kcal 남음`}
            </span>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <ProgressBar
            label="탄수화물"
            value={totals.carbs}
            target={targets.carbs_g?.value ?? null}
            unit="g"
            digits={0}
            tone="amber"
          />
          <ProgressBar
            label="단백질"
            value={totals.protein}
            target={targets.protein_g?.value ?? null}
            unit="g"
            digits={0}
            tone="brand"
          />
          <ProgressBar
            label="지방"
            value={totals.fat}
            target={targets.fat_g?.value ?? null}
            unit="g"
            digits={0}
            tone="violet"
          />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="칼로리" value={totals.calories === null ? "미기록" : `${fmt(totals.calories)}`} sub="kcal" />
          <Stat label="당류" value={totals.sugar === null ? "미기록" : `${fmt(totals.sugar)}g`} sub="목표 없음" />
          <Stat label="나트륨" value={totals.sodium === null ? "미기록" : `${fmt(totals.sodium)}`} sub="mg" />
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardTitle title="수분" hint={`목표 ${targets.water_ml?.value ? fmt(targets.water_ml.value) : "-"} ml`} />
          <div className="mb-3 flex items-end gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {waterTotal === 0 ? "미기록" : fmt(waterTotal)}
            </span>
            <span className="pb-1 text-xs text-slate-400">ml</span>
          </div>
          <ProgressBar
            label="오늘 섭취"
            value={waterTotal === 0 ? null : waterTotal}
            target={targets.water_ml?.value ?? null}
            unit="ml"
            tone="sky"
          />
          <div className="mt-3 flex gap-2">
            {[250, 500].map((amount) => (
              <form key={amount} action={actions.addWater} className="flex-1">
                <input type="hidden" name="date" value={today} />
                <input type="hidden" name="amount_ml" value={amount} />
                <input type="hidden" name="redirect_to" value="/" />
                <button
                  type="submit"
                  aria-label={`수분 ${amount}ml 추가`}
                  className={cn(buttonGhost, "w-full text-xs")}
                >
                  +{amount}ml
                </button>
              </form>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle title="체중" hint="실측 기록만 통계에 사용" action={<Link href="/body" className="text-xs font-medium text-brand-600">기록</Link>} />
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {latestWeight ? fmt(Number(latestWeight.weight_kg), 1) : "미기록"}
            </span>
            <span className="pb-1 text-xs text-slate-400">kg</span>
            {latestWeight && startWeight ? (
              <Badge tone={Number(latestWeight.weight_kg) <= startWeight ? "brand" : "amber"}>
                시작 대비 {fmt(Number(latestWeight.weight_kg) - startWeight, 1)}kg
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {latestWeight ? `${formatDateKR(latestWeight.date)} ${latestWeight.time?.slice(0, 5) ?? ""} · ${latestWeight.condition}` : "체중을 기록하면 변화 추이가 나타납니다"}
          </p>
          <div className="mt-2">
            <WeightSparkline points={recentWeights} target={targetWeight} />
          </div>
          {targetWeight !== null && latestWeight ? (
            <ProgressBar
              label="목표까지"
              value={Math.max(0, Number(latestWeight.weight_kg) - targetWeight)}
              target={firstWeight ? Math.max(0.1, Number(firstWeight.weight_kg) - targetWeight) : null}
              unit="kg"
              digits={1}
              tone="brand"
            />
          ) : null}
          <div className="mt-3">
            <WeightGuide variant="inline" />
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle
          title="영양제 체크"
          hint={data.supplements.length > 0 ? `${takenIds.size} / ${data.supplements.length} 복용` : "설정에서 영양제를 추가할 수 있습니다"}
          action={<Link href="/settings" className="text-xs font-medium text-brand-600">관리</Link>}
        />
        {data.supplements.length === 0 ? (
          <EmptyState>등록된 활성 영양제가 없습니다</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.supplements.map((s) => {
              const taken = takenIds.has(s.id);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "truncate text-sm font-medium",
                        taken ? "text-slate-400 line-through" : "text-slate-800",
                      )}
                    >
                      {s.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {[s.dosage, s.timing].filter(Boolean).join(" · ") || "복용 정보 없음"}
                    </p>
                  </div>
                  <form action={actions.toggleSupplementTaken}>
                    <input type="hidden" name="supplement_id" value={s.id} />
                    <input type="hidden" name="date" value={today} />
                    <input type="hidden" name="taken" value={taken ? "false" : "true"} />
                    <input type="hidden" name="redirect_to" value="/" />
                    <button
                      type="submit"
                      aria-pressed={taken}
                      className={cn(
                        "inline-flex min-h-[36px] items-center rounded-xl px-3 text-xs font-semibold transition",
                        taken
                          ? "bg-brand-50 text-brand-700"
                          : "border border-slate-200 text-slate-500 hover:bg-slate-50",
                      )}
                    >
                      {taken ? "복용 완료" : "체크"}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle
          title="최근 운동"
          hint="운동 기록 · 상세 세트"
          action={<Link href="/workouts" className="text-xs font-medium text-brand-600">전체</Link>}
        />
        {data.workouts.length === 0 ? (
          <EmptyState>
            아직 운동 기록이 없습니다.{" "}
            <Link href="/workouts" className="text-brand-600 underline">
              첫 운동 기록하기
            </Link>
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.workouts.map((w) => (
              <li key={w.session_id}>
                <Link
                  href={`/workouts/${w.session_id}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 transition hover:bg-slate-100"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{w.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateKR(w.date)} · {w.category}
                      {w.duration_min ? ` · ${w.duration_min}분` : ""}
                      {w.estimated_kcal ? ` · ${fmt(Number(w.estimated_kcal))}kcal` : ""}
                    </p>
                  </div>
                  {w.rpe ? <Badge tone="sky">RPE {w.rpe}</Badge> : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle title="오늘 컨디션" action={<Link href="/body" className="text-xs font-medium text-brand-600">기록</Link>} />
        {data.condition ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="수면" value={data.condition.sleep_hours ? `${fmt(Number(data.condition.sleep_hours), 1)}시간` : "미기록"} />
            <Stat label="수면 질" value={data.condition.sleep_quality ? `${data.condition.sleep_quality}/5` : "미기록"} />
            <Stat label="에너지" value={data.condition.energy_level ? `${data.condition.energy_level}/5` : "미기록"} />
            <Stat label="피로" value={data.condition.fatigue_level ? `${data.condition.fatigue_level}/5` : "미기록"} />
          </div>
        ) : (
          <EmptyState>오늘 컨디션 기록이 없습니다</EmptyState>
        )}
      </Card>

      <p className="pb-2 text-center text-[10px] leading-relaxed text-slate-400">
        식단을 기록하지 않은 날의 영양소는 0이 아닌 미기록으로 집계하고, 섭취 계획은 실제 섭취 통계에서 제외합니다.
      </p>
    </div>
  );
}
