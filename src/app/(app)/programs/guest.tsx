"use client";

import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { ProgramsView, type ProgramTabKey, type ProgramsData } from "@/app/(app)/programs/view";
import {
  guestActiveProgram,
  guestProgramExercises,
  guestProgramMealRules,
  guestProgramWorkouts,
  guestPrograms,
  guestSessionsByDate,
  guestWorkoutsDesc,
} from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";
import { todayKST } from "@/lib/utils";

export function ProgramsGuest({
  tab,
  error,
  created,
}: {
  tab: ProgramTabKey;
  error?: string | null;
  created?: boolean;
}) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<ProgramsData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const today = todayKST();
    const programs = guestPrograms(state);
    const active = programs.find((p) => p.is_active) ?? null;
    const activeProgram = active ?? guestActiveProgram(state);

    const workouts = activeProgram ? guestProgramWorkouts(activeProgram.id, state) : [];
    const exercises = activeProgram ? guestProgramExercises(activeProgram.id, state) : [];
    const rules = activeProgram ? guestProgramMealRules(activeProgram.id, state) : [];
    const sessions = activeProgram
      ? guestWorkoutsDesc(1000, state)
          .filter((s) => s.date >= activeProgram.start_date)
          .map((s) => ({ date: s.date, title: s.title }))
      : [];

    return {
      today,
      tab,
      error: error ?? null,
      created: Boolean(created),
      tableReady: true,
      programs,
      workouts,
      exercises,
      rules,
      sessions,
      todaySessions: guestSessionsByDate(today, state),
    };
  }, [version, tab, error, created]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 프로그램을 불러오고 있습니다" />;
  return <ProgramsView data={data} actions={actions} />;
}
