import type { Metadata } from "next";
import { addWorkoutSession, deleteWorkoutSession } from "@/app/actions/workouts";
import { WorkoutsGuest } from "@/app/(app)/workouts/guest";
import { WorkoutsView } from "@/app/(app)/workouts/view";
import { SetupNotice } from "@/components/setup-notice";
import { loadPageSession } from "@/lib/session";
import type { WorkoutSession, WorkoutSet } from "@/lib/types";
import { todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "운동 기록",
  description: "운동 세션과 종목·세트를 기록하고 총 볼륨을 확인합니다.",
};

export default async function WorkoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : todayKST();

  if (!session) {
    return <WorkoutsGuest date={date} error={params.error ?? null} />;
  }

  const { supabase, user } = session;

  const { data: sessionData } = await supabase
    .from("workout_session")
    .select("*")
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .order("start_time", { ascending: false, nullsFirst: false })
    .limit(40);

  const sessions = (sessionData ?? []) as WorkoutSession[];
  const sessionIds = sessions.map((s) => s.session_id);

  const { data: setData } = sessionIds.length
    ? await supabase.from("workout_set").select("*").eq("user_id", user.id).in("session_id", sessionIds)
    : { data: [] as WorkoutSet[] };

  return (
    <WorkoutsView
      data={{
        date,
        sessions,
        sets: (setData ?? []) as WorkoutSet[],
        error: params.error ?? null,
      }}
      actions={{ addWorkoutSession, deleteWorkoutSession }}
    />
  );
}
