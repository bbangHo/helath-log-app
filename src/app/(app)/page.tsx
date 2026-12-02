import type { Metadata } from "next";
import { addWater, toggleSupplementTaken } from "@/app/actions/logs";
import { DashboardGuest } from "@/app/(app)/dashboard-guest";
import { DashboardView, type DashboardData } from "@/app/(app)/dashboard-view";
import { SetupNotice } from "@/components/setup-notice";
import { loadProfile } from "@/lib/queries";
import { loadPageSession } from "@/lib/session";
import type { ConditionLog, MealLog, Program, Supplement, SupplementLog, WaterLog, WeightLog, WorkoutSession } from "@/lib/types";
import { weekdayOf } from "@/lib/programs";
import { todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "오늘의 기록",
  description: "오늘 먹은 것·마신 물·운동·체중·컨디션을 한 화면에서 확인합니다.",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; welcome?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;

  // 비회원(게스트)은 브라우저에 저장된 기록으로 같은 화면을 본다.
  if (!session) {
    return <DashboardGuest welcome={Boolean(params.welcome)} error={params.error ?? null} />;
  }

  const { supabase, user } = session;
  const today = todayKST();

  const { profile, targets, hasProfile } = await loadProfile(supabase, user.id);

  const [
    mealRes,
    waterRes,
    supplementRes,
    supplementLogRes,
    weightRes,
    workoutRes,
    conditionRes,
  ] = await Promise.all([
    supabase.from("meal_log").select("*").eq("user_id", user.id).eq("date", today).order("time", { ascending: true }),
    supabase.from("water_log").select("*").eq("user_id", user.id).eq("date", today),
    supabase
      .from("supplement")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("timing", { ascending: true }),
    supabase.from("supplement_log").select("*").eq("user_id", user.id).eq("date", today),
    supabase
      .from("weight_log")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_measured", true)
      .order("date", { ascending: false })
      .order("time", { ascending: false, nullsFirst: false })
      .limit(90),
    supabase
      .from("workout_session")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .order("start_time", { ascending: false, nullsFirst: false })
      .limit(3),
    supabase.from("condition_log").select("*").eq("user_id", user.id).eq("date", today).limit(1),
  ]);

  const meals = (mealRes.data ?? []) as MealLog[];
  const waters = (waterRes.data ?? []) as WaterLog[];
  const supplements = (supplementRes.data ?? []) as Supplement[];
  const supplementLogs = (supplementLogRes.data ?? []) as SupplementLog[];
  const measuredWeightsDesc = (weightRes.data ?? []) as WeightLog[];
  const workouts = (workoutRes.data ?? []) as WorkoutSession[];
  const condition = ((conditionRes.data ?? []) as ConditionLog[])[0] ?? null;

  // 진행 중인 프로그램(테이블이 없으면 조용히 건너뛴다)
  let activeProgram: Program | null = null;
  let todayProgramWorkout: DashboardData["todayProgramWorkout"] = null;
  const programRes = await supabase
    .from("program")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1);
  if (!programRes.error && programRes.data && programRes.data.length > 0) {
    activeProgram = programRes.data[0] as Program;
    const planRes = await supabase
      .from("program_workout")
      .select("id, title, category, duration_min")
      .eq("user_id", user.id)
      .eq("program_id", activeProgram.id)
      .eq("weekday", weekdayOf(today))
      .maybeSingle();
    if (!planRes.error && planRes.data) {
      todayProgramWorkout = planRes.data as {
        id: string;
        title: string;
        category: string;
        duration_min: number | null;
      };
    }
  }

  return (
    <DashboardView
      data={{
        today,
        profile,
        targets,
        hasProfile,
        meals,
        waters,
        supplements,
        supplementLogs,
        measuredWeightsDesc,
        workouts,
        condition,
        activeProgram,
        todayProgramWorkout,
        error: params.error ?? null,
        welcome: Boolean(params.welcome),
      }}
      actions={{ addWater, toggleSupplementTaken }}
    />
  );
}
