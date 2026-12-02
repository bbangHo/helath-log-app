import type { Metadata } from "next";
import {
  addMealRule,
  addProgramExercise,
  addWorkoutDay,
  createProgram,
  createProgramFromTemplate,
  deleteMealRule,
  deleteProgram,
  deleteProgramExercise,
  deleteWorkoutDay,
  loadTodayMeals,
  loadTodayWorkout,
  toggleProgramActive,
} from "@/app/actions/programs";
import { ProgramsGuest } from "@/app/(app)/programs/guest";
import { ProgramsView, type ProgramTabKey } from "@/app/(app)/programs/view";
import { SetupNotice } from "@/components/setup-notice";
import { loadPageSession } from "@/lib/session";
import {
  type Program,
  type ProgramExercise,
  type ProgramMealRule,
  type ProgramWorkout,
  type WorkoutSession,
} from "@/lib/types";
import { todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "프로그램",
  description: "주 단위 운동 루틴과 장기 식단 규칙을 만들고 오늘 할 운동을 바로 기록합니다.",
};

const TAB_KEYS: ProgramTabKey[] = ["today", "plan", "diet", "manage"];

const ACTIONS = {
  createProgram,
  createProgramFromTemplate,
  deleteProgram,
  toggleProgramActive,
  addWorkoutDay,
  deleteWorkoutDay,
  addProgramExercise,
  deleteProgramExercise,
  addMealRule,
  deleteMealRule,
  loadTodayWorkout,
  loadTodayMeals,
};

export default async function ProgramsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string; created?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;
  const tab: ProgramTabKey = TAB_KEYS.find((t) => t === params.tab) ?? "today";
  const today = todayKST();

  if (!session) {
    return <ProgramsGuest tab={tab} error={params.error ?? null} created={Boolean(params.created)} />;
  }

  const { supabase, user } = session;

  const programRes = await supabase
    .from("program")
    .select("*")
    .eq("user_id", user.id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });

  if (programRes.error) {
    return (
      <ProgramsView
        data={{
          today,
          tab,
          error: params.error ?? null,
          created: Boolean(params.created),
          tableReady: false,
          programs: [],
          workouts: [],
          exercises: [],
          rules: [],
          sessions: [],
          todaySessions: [],
        }}
        actions={ACTIONS}
      />
    );
  }

  const programs = (programRes.data ?? []) as Program[];
  const active = programs.find((p) => p.is_active) ?? null;

  let workouts: ProgramWorkout[] = [];
  let exercises: ProgramExercise[] = [];
  let rules: ProgramMealRule[] = [];
  let sessions: { date: string; title: string }[] = [];
  let todaySessions: WorkoutSession[] = [];

  if (active) {
    const [workoutRes, exerciseRes, ruleRes, sessionRes] = await Promise.all([
      supabase
        .from("program_workout")
        .select("*")
        .eq("user_id", user.id)
        .eq("program_id", active.id)
        .order("weekday", { ascending: true }),
      supabase
        .from("program_exercise")
        .select("*")
        .eq("user_id", user.id)
        .eq("program_id", active.id)
        .order("weekday", { ascending: true })
        .order("exercise_order", { ascending: true }),
      supabase
        .from("program_meal_rule")
        .select("*")
        .eq("user_id", user.id)
        .eq("program_id", active.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("workout_session")
        .select("date, title")
        .eq("user_id", user.id)
        .gte("date", active.start_date)
        .order("date", { ascending: false }),
    ]);
    workouts = (workoutRes.data ?? []) as ProgramWorkout[];
    exercises = (exerciseRes.data ?? []) as ProgramExercise[];
    rules = (ruleRes.data ?? []) as ProgramMealRule[];
    sessions = (sessionRes.data ?? []) as { date: string; title: string }[];

    const todayRes = await supabase.from("workout_session").select("*").eq("user_id", user.id).eq("date", today);
    todaySessions = (todayRes.data ?? []) as WorkoutSession[];
  }

  return (
    <ProgramsView
      data={{
        today,
        tab,
        error: params.error ?? null,
        created: Boolean(params.created),
        tableReady: true,
        programs,
        workouts,
        exercises,
        rules,
        sessions,
        todaySessions,
      }}
      actions={ACTIONS}
    />
  );
}
