import Link from "next/link";
import { DietWeightChart, MacroEnergyChart, WeeklyBars, WeightChart } from "@/components/charts";
import { Badge, Card, CardTitle, EmptyState, Stat } from "@/components/ui";
import { loadProfile } from "@/lib/queries";
import { requireSession } from "@/lib/session";
import {
  buildSeries,
  dietWeightCorrelation,
  eachDate,
  interpretCorrelation,
  parseRange,
  rangeLabel,
  rangeStart,
  summarizePeriod,
  weeklyBuckets,
  type RangeKey,
} from "@/lib/stats";
import type { ConditionLog, MealLog, WeightLog, WorkoutSession, WorkoutSet } from "@/lib/types";
import { fmt, formatDateKR, round1, todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: 7, label: "7일" },
  { key: 30, label: "30일" },
  { key: 90, label: "90일" },
  { key: "all", label: "전체" },
];

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { supabase, user } = await requireSession();
  const params = await searchParams;
  const range = parseRange(params.range);
  const today = todayKST();

  const { profile, targets } = await loadProfile(supabase, user.id);

  const [earliestWeightRes, earliestMealRes, earliestWorkoutRes] = await Promise.all([
    supabase.from("weight_log").select("date").eq("user_id", user.id).order("date", { ascending: true }).limit(1),
    supabase.from("meal_log").select("date").eq("user_id", user.id).order("date", { ascending: true }).limit(1),
    supabase.from("workout_session").select("date").eq("user_id", user.id).order("date", { ascending: true }).limit(1),
  ]);

  const earliestCandidates = [
    earliestWeightRes.data?.[0]?.date,
    earliestMealRes.data?.[0]?.date,
    earliestWorkoutRes.data?.[0]?.date,
  ].filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d));

  const earliest = earliestCandidates.length > 0 ? earliestCandidates.sort()[0] : null;
  const start = rangeStart(range, earliest, today);
  const dates = eachDate(start, today);

  const [weightRes, mealRes, workoutRes, conditionRes] = await Promise.all([
    supabase
      .from("weight_log")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", start)
      .lte("date", today)
      .order("date", { ascending: true })
      .order("time", { ascending: true, nullsFirst: true }),
    supabase
      .from("meal_log")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", start)
      .lte("date", today)
      .order("date", { ascending: true })
      .order("time", { ascending: true, nullsFirst: true }),
    supabase
      .from("workout_session")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", start)
      .lte("date", today)
      .order("date", { ascending: true }),
    supabase
      .from("condition_log")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", start)
      .lte("date", today)
      .order("date", { ascending: true }),
  ]);

  const weights = (weightRes.data ?? []) as WeightLog[];
  const meals = (mealRes.data ?? []) as MealLog[];
  const workouts = (workoutRes.data ?? []) as WorkoutSession[];
  const conditions = (conditionRes.data ?? []) as ConditionLog[];

  const sessionIdByDate = new Map<string, string[]>();
  for (const session of workouts) {
    const list = sessionIdByDate.get(session.date) ?? [];
    list.push(session.session_id);
    sessionIdByDate.set(session.date, list);
  }

  const sessionIds = workouts.map((w) => w.session_id);
  let sets: WorkoutSet[] = [];
  if (sessionIds.length > 0) {
    const { data } = await supabase
      .from("workout_set")
      .select("session_id, weight_kg, reps")
      .eq("user_id", user.id)
      .in("session_id", sessionIds.slice(0, 200));
    sets = (data ?? []) as WorkoutSet[];
  }

  const points = buildSeries(
    dates,
    meals,
    weights,
    workouts.map((w) => ({ date: w.date, duration_min: w.duration_min })),
    sets.map((s) => ({ sessionKey: s.session_id, weight_kg: s.weight_kg, reps: s.reps })),
    sessionIdByDate,
  );

  const summary = summarizePeriod(points, {
    calories: targets.calories_kcal?.value ?? null,
    protein: targets.protein_g?.value ?? null,
    carbs: targets.carbs_g?.value ?? null,
    fat: targets.fat_g?.value ?? null,
  });
  const targetWeightRaw = profile.target_weight_kg ?? null;
  const targetWeight = targetWeightRaw === null ? null : Number(targetWeightRaw);
  const buckets = weeklyBuckets(points);
  const { correlation } = dietWeightCorrelation(points, weights);

  const conditionStats = {
    sleep: avg(conditions.map((c) => Number(c.sleep_hours)).filter((v) => Number.isFinite(v) && v > 0)),
    sleepQuality: avg(conditions.map((c) => Number(c.sleep_quality)).filter((v) => Number.isFinite(v) && v > 0)),
    energy: avg(conditions.map((c) => Number(c.energy_level)).filter((v) => Number.isFinite(v) && v > 0)),
    fatigue: avg(conditions.map((c) => Number(c.fatigue_level)).filter((v) => Number.isFinite(v) && v > 0)),
    days: conditions.length,
  };

  const weeks = summary.totalDays / 7;
  // 기록이 없는 앞쪽 주는 그래프·리포트에서 뺀다(0으로 채우지 않음).
  const firstDataIndex = points.findIndex(
    (p) => p.calories !== null || p.measured !== null || p.estimated !== null || p.workoutCount > 0,
  );
  const dataStart = firstDataIndex >= 0 ? points[firstDataIndex].date : null;
  const reportBuckets = dataStart ? buckets.filter((bucket) => bucket.end >= dataStart) : [];

  // 주당 평균은 선택한 기간(예: 90일)이 아니라 실제 기록이 있는 구간으로 나눈다.
  const activeWeeks = Math.max(dataStart ? eachDate(dataStart, today).length / 7 : weeks, 1 / 7);
  const perWeekWeight =
    summary.weight && summary.weight.days > 0
      ? round1(summary.weight.delta / Math.max(summary.weight.days / 7, 1 / 7))
      : null;
  const workoutPerWeek = round1(summary.workoutCount / activeWeeks);

  const noData =
    weights.length === 0 && meals.length === 0 && workouts.length === 0 && conditions.length === 0;

  if (noData) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">통계</h1>
          <p className="mt-1 text-xs text-slate-500">체중 추이와 식단의 관계를 기간별로 봅니다.</p>
        </header>
        <Card>
          <CardTitle title="아직 통계로 볼 기록이 없습니다" hint="기록이 쌓이면 이 화면이 자동으로 채워집니다" />
          <EmptyState>
            <div className="space-y-3">
              <p>식단·체중·운동을 며칠만 기록해 보세요. 체중 그래프와 식단 상관관계가 바로 나타납니다.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/meals" className="rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white">
                  식단 기록하기
                </Link>
                <Link href="/body" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">
                  체중 기록하기
                </Link>
                <Link href="/programs" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">
                  프로그램 시작하기
                </Link>
              </div>
            </div>
          </EmptyState>
        </Card>
      </div>
    );
  }

  const weightChange = summary.weight;
  const measuredWeights = weights.filter((w) => w.is_measured);
  const firstMeasured = measuredWeights[0] ?? null;
  const lastMeasured = measuredWeights[measuredWeights.length - 1] ?? null;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">통계 · 리포트</h1>
          <p className="mt-1 text-xs text-slate-500">
            {formatDateKR(start)} ~ {formatDateKR(today)} · {rangeLabel(range)}
          </p>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {RANGES.map((item) => (
            <Link
              key={String(item.key)}
              href={`/stats?range=${item.key}`}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                range === item.key ? "bg-white text-brand-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat
          label="체중 변화"
          value={
            weightChange
              ? `${weightChange.delta > 0 ? "+" : ""}${fmt(weightChange.delta, 1)}kg`
              : "미기록"
          }
          sub={weightChange ? `${fmt(weightChange.from, 1)} → ${fmt(weightChange.to, 1)}kg` : "실측 기준"}
        />
        <Stat
          label="주당 평균 변화"
          value={perWeekWeight === null ? "미기록" : `${perWeekWeight > 0 ? "+" : ""}${fmt(perWeekWeight, 2)}kg`}
          sub="실측 체중 기준"
        />
        <Stat
          label="평균 섭취"
          value={summary.avgCalories === null ? "미기록" : fmt(summary.avgCalories)}
          sub={
            summary.calorieGap === null
              ? `기록 ${summary.recordedDays}일`
              : `목표 대비 ${summary.calorieGap > 0 ? "+" : ""}${fmt(summary.calorieGap)}kcal · ${summary.recordedDays}일 기록`
          }
        />
        <Stat
          label="평균 단백질"
          value={summary.avgProtein === null ? "미기록" : `${fmt(summary.avgProtein, 0)}g`}
          sub={summary.proteinTarget ? `목표 ${fmt(summary.proteinTarget, 0)}g` : "기록일 기준"}
        />
        <Stat
          label="운동"
          value={workoutPerWeek === null ? "미기록" : `${fmt(workoutPerWeek, 1)}회/주`}
          sub={`총 ${summary.workoutCount}회 · 총 볼륨 ${fmt(summary.totalVolume)}kg`}
        />
        <Stat
          label="평균 수면"
          value={conditionStats.sleep === null ? "미기록" : `${fmt(conditionStats.sleep, 1)}h`}
          sub={conditionStats.days > 0 ? `컨디션 ${conditionStats.days}일 기록` : "컨디션 기록 기준"}
        />
      </div>

      <Card>
        <CardTitle
          title="체중 추이"
          hint={
            targetWeight
              ? `목표 ${fmt(targetWeight, 1)}kg · 실측 ${weights.filter((w) => w.is_measured).length}건`
              : `실측 ${weights.filter((w) => w.is_measured).length}건`
          }
          action={
            <Link href="/body" className="text-xs font-medium text-brand-600">
              기록 →
            </Link>
          }
        />
        <WeightChart points={points} target={targetWeight} />
        {weightChange && firstMeasured && lastMeasured ? (
          <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
            {formatDateKR(firstMeasured.date)} → {formatDateKR(lastMeasured.date)} ({fmt(weightChange.days)}일) 동안{" "}
            <strong className="font-semibold text-slate-700">
              {weightChange.delta > 0 ? "+" : ""}
              {fmt(weightChange.delta, 1)}kg
            </strong>
            {" · "}주당{" "}
            {perWeekWeight === null ? "-" : `${perWeekWeight > 0 ? "+" : ""}${fmt(perWeekWeight, 2)}kg`}
          </p>
        ) : null}
      </Card>

      <Card>
        <CardTitle
          title="식단 → 체중 상관관계"
          hint="같은 기간의 섭취 칼로리와 체중 곡선을 겹쳐 봅니다"
        />
        <DietWeightChart points={points} targetCalories={targets.calories_kcal?.value ?? null} />

        <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">최근 {summary.recordedDays}일 기록 기준</span>
            <Badge tone={correlation.r === null ? "slate" : correlation.r < -0.2 ? "brand" : "amber"}>
              {correlation.r === null
                ? `상관계수 계산 전 (${correlation.n}/4구간)`
                : `상관계수 r = ${fmt(correlation.r, 2)} · n=${correlation.n}`}
            </Badge>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            {summary.avgCalories === null
              ? "식단 기록이 없어 평균 섭취를 계산할 수 없습니다."
              : `평균 ${fmt(summary.avgCalories)}kcal 섭취${
                  summary.calorieGap === null
                    ? ""
                    : ` (목표 ${summary.calorieGap > 0 ? "+" : ""}${fmt(summary.calorieGap)}kcal)`
                }${
                  weightChange ? ` · 체중 ${weightChange.delta > 0 ? "+" : ""}${fmt(weightChange.delta, 1)}kg` : ""
                }`}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            {interpretCorrelation(correlation.r)}
            {correlation.slopeKgPer100kcal !== null ? (
              <>
                {" · "}섭취가 100kcal 많았던 구간은 체중 변화가{" "}
                {fmt(correlation.slopeKgPer100kcal, Math.abs(correlation.slopeKgPer100kcal) < 0.1 ? 3 : 2)}kg 더{" "}
                {correlation.slopeKgPer100kcal >= 0 ? "높았습니다" : "낮았습니다"}.
              </>
            ) : null}
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            연속된 실측 체중 측정 사이(1~14일)의 기록일 평균 섭취 칼로리와 체중 변화를 짝지어 계산합니다. 식단을
            기록하지 않은 날은 평균에서 제외합니다.
          </p>
        </div>
      </Card>

      <Card>
        <CardTitle title="탄·단·지 에너지 추이" hint="일별 탄수화물·단백질·지방의 칼로리 환산" />
        <MacroEnergyChart points={points} targetCalories={targets.calories_kcal?.value ?? null} />
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="평균 탄수화물" value={summary.avgCarbs === null ? "미기록" : `${fmt(summary.avgCarbs, 0)}g`} />
          <Stat label="평균 단백질" value={summary.avgProtein === null ? "미기록" : `${fmt(summary.avgProtein, 0)}g`} />
          <Stat label="평균 지방" value={summary.avgFat === null ? "미기록" : `${fmt(summary.avgFat, 0)}g`} />
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardTitle title="주간 운동 횟수" hint="주 단위로 묶은 운동 세션 수" />
          <WeeklyBars
            items={reportBuckets.map((b) => ({ label: b.label.split("~")[0], value: b.workouts }))}
            unit="회"
            label="주간 운동"
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Stat label="총 운동 시간" value={`${fmt(points.reduce((a, p) => a + (p.durationMin ?? 0), 0))}분`} />
            <Stat label="평균 소요" value={summary.avgDuration === null ? "미기록" : `${summary.avgDuration}분`} />
          </div>
        </Card>

        <Card>
          <CardTitle title="컨디션 평균" hint="기록한 날만 평균에 포함" />
          {conditionStats.days === 0 ? (
            <EmptyState>
              컨디션 기록이 없습니다.{" "}
              <Link href="/body" className="text-brand-600 underline">
                기록하기
              </Link>
            </EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Stat label="수면" value={conditionStats.sleep === null ? "미기록" : `${fmt(conditionStats.sleep, 1)}시간`} />
              <Stat label="수면 질" value={conditionStats.sleepQuality === null ? "미기록" : `${fmt(conditionStats.sleepQuality, 1)}/5`} />
              <Stat label="에너지" value={conditionStats.energy === null ? "미기록" : `${fmt(conditionStats.energy, 1)}/5`} />
              <Stat label="피로" value={conditionStats.fatigue === null ? "미기록" : `${fmt(conditionStats.fatigue, 1)}/5`} />
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardTitle title="주간 리포트" hint="주 단위 섭취·체중·운동 요약 (최근 8주)" />
        {reportBuckets.length === 0 ? (
          <EmptyState>표시할 주간 데이터가 없습니다</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-2 py-1.5 text-left font-medium">주</th>
                  <th className="whitespace-nowrap px-2 py-1.5 text-right font-medium">평균 섭취</th>
                  <th className="whitespace-nowrap px-2 py-1.5 text-right font-medium">기록일</th>
                  <th className="whitespace-nowrap px-2 py-1.5 text-right font-medium">운동</th>
                  <th className="whitespace-nowrap px-2 py-1.5 text-right font-medium">체중 변화</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportBuckets.slice(-8).map((bucket) => (
                  <tr key={bucket.start}>
                    <td className="whitespace-nowrap px-2 py-1.5 text-slate-600">{bucket.label}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right text-slate-700">
                      {bucket.avgCalories === null ? "—" : `${fmt(bucket.avgCalories)}`}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right text-slate-500">
                      {bucket.recordedDays}/{bucket.plannedDays}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right text-slate-500">{bucket.workouts}회</td>
                    <td
                      className={`whitespace-nowrap px-2 py-1.5 text-right font-medium ${
                        bucket.weightDelta === null
                          ? "text-slate-300"
                          : bucket.weightDelta > 0
                            ? "text-rose-500"
                            : "text-brand-700"
                      }`}
                    >
                      {bucket.weightDelta === null
                        ? "—"
                        : `${bucket.weightDelta > 0 ? "+" : ""}${fmt(bucket.weightDelta, 1)}kg`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
          미기록일은 0으로 치지 않고 평균에서 제외하며, 섭취 계획은 실제 섭취 통계에서 빠집니다.
        </p>
      </Card>
    </div>
  );
}
