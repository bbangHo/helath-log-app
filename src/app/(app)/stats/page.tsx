import type { Metadata } from "next";
import { StatsGuest } from "@/app/(app)/stats/guest";
import { StatsView } from "@/app/(app)/stats/view";
import { SetupNotice } from "@/components/setup-notice";
import { loadProfile } from "@/lib/queries";
import { loadPageSession } from "@/lib/session";
import { parseRange, rangeStart } from "@/lib/stats";
import type { ConditionLog, MealLog, WeightLog, WorkoutSession, WorkoutSet } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "통계",
  description: "기간별 체중 추이·평균 섭취·운동 횟수와 식단→체중 상관관계를 봅니다.",
};

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;
  const range = parseRange(params.range);

  if (!session) {
    return <StatsGuest range={range} />;
  }

  const { supabase, user } = session;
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

  return (
    <StatsView
      data={{
        range,
        today,
        start,
        profile,
        targets,
        weights,
        meals,
        workouts,
        sets,
        conditions,
      }}
    />
  );
}
