import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { addWorkoutSet, deleteWorkoutSet } from "@/app/actions/workouts";
import { WorkoutDetailGuest } from "@/app/(app)/workouts/[sessionId]/guest";
import { WorkoutDetailView } from "@/app/(app)/workouts/detail-view";
import { SetupNotice } from "@/components/setup-notice";
import { loadPageSession } from "@/lib/session";
import type { WorkoutSession, WorkoutSet } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "운동 상세",
};

export default async function WorkoutDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { configured, session } = await loadPageSession();
  if (!configured) return <SetupNotice />;

  const { sessionId } = await params;
  const { error } = await searchParams;

  if (!session) {
    return <WorkoutDetailGuest sessionId={sessionId} error={error ?? null} />;
  }

  const { supabase, user } = session;

  const { data: sessionData } = await supabase
    .from("workout_session")
    .select("*")
    .eq("user_id", user.id)
    .eq("session_id", sessionId)
    .maybeSingle();

  if (!sessionData) notFound();

  const { data: setData } = await supabase
    .from("workout_set")
    .select("*")
    .eq("user_id", user.id)
    .eq("session_id", sessionId)
    .order("exercise_order", { ascending: true })
    .order("set_number", { ascending: true, nullsFirst: true });

  return (
    <WorkoutDetailView
      data={{
        session: sessionData as WorkoutSession,
        sets: (setData ?? []) as WorkoutSet[],
        error: error ?? null,
      }}
      actions={{ addWorkoutSet, deleteWorkoutSet }}
    />
  );
}
