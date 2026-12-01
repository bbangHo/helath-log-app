import type { MealLog, WeightLog } from "@/lib/types";
import { addDays, num, round1, todayKST } from "@/lib/utils";

export type DayPoint = {
  date: string;
  calories: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  mealCount: number;
  measured: number | null;
  estimated: number | null;
  movingAvg: number | null;
  workoutCount: number;
  workoutVolume: number;
  durationMin: number | null;
};

export type WeightChange = {
  from: number;
  to: number;
  delta: number;
  days: number;
};

export type WeeklyBucket = {
  label: string;
  start: string;
  end: string;
  avgCalories: number | null;
  recordedDays: number;
  plannedDays: number;
  workouts: number;
  volume: number;
  weightStart: number | null;
  weightEnd: number | null;
  weightDelta: number | null;
};

export type Correlation = {
  n: number;
  r: number | null;
  slopeKgPer100kcal: number | null;
};

const MAX_DAYS = 370;

/** start~end(포함) 날짜 문자열 배열 (최대 370일) */
export function eachDate(start: string, end: string): string[] {
  const out: string[] = [];
  let cursor = start;
  for (let i = 0; i < MAX_DAYS && cursor <= end; i += 1) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

/** 기간 종류 → 조회 시작일. "all" 이면 가장 오래된 기록부터(최대 1년). */
export function rangeStart(range: RangeKey, earliest: string | null, today = todayKST()): string {
  if (range === "all") {
    const fallback = addDays(today, -29);
    if (!earliest) return fallback;
    const capped = addDays(today, -MAX_DAYS);
    return earliest > capped ? earliest : capped;
  }
  return addDays(today, -(range - 1));
}

export type RangeKey = 7 | 30 | 90 | "all";

export function parseRange(value: string | undefined): RangeKey {
  if (value === "7") return 7;
  if (value === "90") return 90;
  if (value === "all") return "all";
  return 30;
}

export function rangeLabel(range: RangeKey): string {
  return range === "all" ? "전체" : `${range}일`;
}

function sumValues(meals: MealLog[], field: keyof MealLog): number | null {
  const values = meals.map((m) => num(m[field])).filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0);
}

/**
 * 일별 시계열을 만든다.
 * - 식단을 기록하지 않은 날의 영양소는 0 이 아니라 null(미기록) — 평균 분모에서 제외.
 * - 체중은 실측/추정을 나누고, 이동평균은 실측만으로 계산한다.
 */
export function buildSeries(
  dates: string[],
  meals: MealLog[],
  weights: WeightLog[],
  workouts: { date: string; duration_min: number | null }[],
  sets: { sessionKey: string; weight_kg: number | string | null; reps: number | null }[],
  sessionIdByDate: Map<string, string[]>,
): DayPoint[] {
  const mealsByDate = new Map<string, MealLog[]>();
  for (const m of meals) {
    const list = mealsByDate.get(m.date) ?? [];
    list.push(m);
    mealsByDate.set(m.date, list);
  }

  const measuredByDate = new Map<string, number>();
  const estimatedByDate = new Map<string, number>();
  for (const w of weights) {
    const value = Number(w.weight_kg);
    if (!Number.isFinite(value)) continue;
    if (w.is_measured) measuredByDate.set(w.date, value);
    else estimatedByDate.set(w.date, value);
  }

  const workoutsByDate = new Map<string, { count: number; duration: number | null }>();
  for (const w of workouts) {
    const entry = workoutsByDate.get(w.date) ?? { count: 0, duration: null };
    entry.count += 1;
    if (w.duration_min !== null) entry.duration = (entry.duration ?? 0) + w.duration_min;
    workoutsByDate.set(w.date, entry);
  }

  const volumeByDate = new Map<string, number>();
  const dateBySession = new Map<string, string>();
  for (const [date, ids] of sessionIdByDate) {
    for (const id of ids) dateBySession.set(id, date);
  }
  for (const s of sets) {
    const date = dateBySession.get(s.sessionKey);
    if (!date) continue;
    const weight = num(s.weight_kg);
    if (weight === null || !s.reps) continue;
    volumeByDate.set(date, (volumeByDate.get(date) ?? 0) + weight * s.reps);
  }

  return dates.map((date, index) => {
    const dayMeals = mealsByDate.get(date) ?? [];
    const workout = workoutsByDate.get(date);

    // 7일 이동평균: 이 날짜까지 최근 7일 안의 실측값만 평균 (미기록일은 제외)
    const window: number[] = [];
    for (let i = Math.max(0, index - 6); i <= index; i += 1) {
      const value = measuredByDate.get(dates[i]);
      if (value !== undefined) window.push(value);
    }

    return {
      date,
      calories: sumValues(dayMeals, "calories_kcal"),
      carbs: sumValues(dayMeals, "carbs_g"),
      protein: sumValues(dayMeals, "protein_g"),
      fat: sumValues(dayMeals, "fat_g"),
      mealCount: dayMeals.length,
      measured: measuredByDate.get(date) ?? null,
      estimated: estimatedByDate.get(date) ?? null,
      movingAvg: window.length > 0 ? round1(window.reduce((a, b) => a + b, 0) / window.length) : null,
      workoutCount: workout?.count ?? 0,
      workoutVolume: Math.round(volumeByDate.get(date) ?? 0),
      durationMin: workout?.duration ?? null,
    };
  });
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export type PeriodSummary = {
  weight: WeightChange | null;
  avgWeight: number | null;
  avgCalories: number | null;
  avgProtein: number | null;
  avgCarbs: number | null;
  avgFat: number | null;
  recordedDays: number;
  totalDays: number;
  calorieTarget: number | null;
  calorieGap: number | null;
  proteinTarget: number | null;
  underTargetDays: number | null;
  overTargetDays: number | null;
  workoutDays: number;
  workoutCount: number;
  totalVolume: number;
  avgDuration: number | null;
};

export function summarizePeriod(
  points: DayPoint[],
  targets: { calories: number | null; protein: number | null; carbs: number | null; fat: number | null },
): PeriodSummary {
  const measuredPoints = points.filter((p) => p.measured !== null);
  const first = measuredPoints[0] ?? null;
  const last = measuredPoints[measuredPoints.length - 1] ?? null;

  const weight: WeightChange | null =
    first && last
      ? {
          from: Number(first.measured),
          to: Number(last.measured),
          delta: round1(Number(last.measured) - Number(first.measured)),
          days: eachDate(first.date, last.date).length,
        }
      : null;

  const recorded = points.filter((p) => p.calories !== null);
  const avgCalories = average(recorded.map((p) => Number(p.calories)));
  const calorieTarget = targets.calories;

  const underTargetDays =
    calorieTarget === null ? null : recorded.filter((p) => Number(p.calories) <= calorieTarget).length;
  const overTargetDays =
    calorieTarget === null ? null : recorded.filter((p) => Number(p.calories) > calorieTarget).length;

  const workoutDays = points.filter((p) => p.workoutCount > 0).length;
  const durations = points.map((p) => p.durationMin).filter((v): v is number => v !== null);

  return {
    weight,
    avgWeight:
      measuredPoints.length > 0 ? round1(average(measuredPoints.map((p) => Number(p.measured))) ?? 0) : null,
    avgCalories: avgCalories === null ? null : Math.round(avgCalories),
    avgProtein: recorded.length ? round1(average(recorded.map((p) => Number(p.protein))) ?? 0) : null,
    avgCarbs: recorded.length ? round1(average(recorded.map((p) => Number(p.carbs))) ?? 0) : null,
    avgFat: recorded.length ? round1(average(recorded.map((p) => Number(p.fat))) ?? 0) : null,
    recordedDays: recorded.length,
    totalDays: points.length,
    calorieTarget,
    calorieGap: avgCalories !== null && calorieTarget !== null ? Math.round(avgCalories - calorieTarget) : null,
    proteinTarget: targets.protein,
    underTargetDays,
    overTargetDays,
    workoutDays,
    workoutCount: points.reduce((acc, p) => acc + p.workoutCount, 0),
    totalVolume: points.reduce((acc, p) => acc + p.workoutVolume, 0),
    avgDuration: average(durations) === null ? null : Math.round(average(durations) ?? 0),
  };
}

/** 월~일 주 단위 묶음 */
export function weeklyBuckets(points: DayPoint[]): WeeklyBucket[] {
  const buckets = new Map<string, DayPoint[]>();
  for (const point of points) {
    const key = weekKey(point.date);
    const list = buckets.get(key) ?? [];
    list.push(point);
    buckets.set(key, list);
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, dayPoints]) => {
      const sorted = dayPoints.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
      const measured = sorted.filter((p) => p.measured !== null);
      const recorded = sorted.filter((p) => p.calories !== null);
      const avgCalories = average(recorded.map((p) => Number(p.calories)));
      const weightStart = measured[0]?.measured ?? null;
      const weightEnd = measured[measured.length - 1]?.measured ?? null;

      return {
        label: `${shortDate(sorted[0].date)}~${shortDate(sorted[sorted.length - 1].date)}`,
        start: sorted[0].date,
        end: sorted[sorted.length - 1].date,
        avgCalories: avgCalories === null ? null : Math.round(avgCalories),
        recordedDays: recorded.length,
        plannedDays: sorted.length,
        workouts: sorted.reduce((acc, p) => acc + p.workoutCount, 0),
        volume: sorted.reduce((acc, p) => acc + p.workoutVolume, 0),
        weightStart,
        weightEnd,
        weightDelta:
          weightStart !== null && weightEnd !== null ? round1(Number(weightEnd) - Number(weightStart)) : null,
      };
    });
}

function weekKey(date: string): string {
  // 그 주의 월요일 날짜를 키로 쓴다 (KST 기준 날짜 문자열)
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=일
  const diff = weekday === 0 ? -6 : 1 - weekday;
  return addDays(date, diff);
}

function shortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${Number(m)}/${Number(d)}`;
}

/**
 * 식단 → 체중 상관관계.
 * 연속된 실측 체중 두 점 사이(1~14일)의 "기록일 평균 섭취 칼로리"와 "체중 변화"를 짝지어
 * 피어슨 상관계수를 낸다. 기록일이 없는 구간은 분모에서 제외한다.
 */
export function dietWeightCorrelation(
  points: DayPoint[],
  weights: WeightLog[],
): { correlation: Correlation; pairs: { date: string; avgCalories: number; delta: number }[] } {
  const measured = weights
    .filter((w) => w.is_measured)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const caloriesByDate = new Map<string, number | null>();
  for (const p of points) caloriesByDate.set(p.date, p.calories);

  const pairs: { date: string; avgCalories: number; delta: number }[] = [];
  for (let i = 1; i < measured.length; i += 1) {
    const prev = measured[i - 1];
    const cur = measured[i];
    const gap = eachDate(prev.date, cur.date).length - 1; // 두 측정 사이 일수
    if (gap < 1 || gap > 14) continue;

    const days = eachDate(addDays(prev.date, 1), cur.date);
    const intakes = days
      .map((d) => caloriesByDate.get(d) ?? null)
      .filter((v): v is number => v !== null);
    if (intakes.length < 2) continue;

    pairs.push({
      date: cur.date,
      avgCalories: Math.round(intakes.reduce((a, b) => a + b, 0) / intakes.length),
      delta: round1(Number(cur.weight_kg) - Number(prev.weight_kg)),
    });
  }

  const n = pairs.length;
  if (n < 4) return { correlation: { n, r: null, slopeKgPer100kcal: null }, pairs };

  const xs = pairs.map((p) => p.avgCalories);
  const ys = pairs.map((p) => p.delta);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  const r = varX > 0 && varY > 0 ? cov / Math.sqrt(varX * varY) : null;
  const slope = varX > 0 ? (cov / varX) * 100 : null;

  return {
    correlation: {
      n,
      r: r === null ? null : Math.round(r * 100) / 100,
      slopeKgPer100kcal: slope === null ? null : Math.round(slope * 1000) / 1000,
    },
    pairs,
  };
}

export function interpretCorrelation(r: number | null): string {
  if (r === null) return "기록이 더 쌓이면 계산됩니다";
  const abs = Math.abs(r);
  const strength = abs >= 0.6 ? "뚜렷한" : abs >= 0.3 ? "어느 정도" : "약한";
  if (r < 0) return `많이 먹은 구간일수록 체중이 덜 줄어드는 ${strength} 관계`;
  return `많이 먹은 구간일수록 체중이 더 늘어나는 ${strength} 관계`;
}
