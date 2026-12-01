"use client";

import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { DashboardView, type DashboardData } from "@/app/(app)/dashboard-view";
import {
  guestActiveProgram,
  guestMealsByDate,
  guestProfile,
  guestProgramWorkouts,
  guestSupplementLogsByDate,
  guestActiveSupplements,
  guestConditionByDate,
  guestMeasuredWeights,
  guestWaterByDate,
  guestWorkoutsDesc,
} from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";
import { weekdayOf } from "@/lib/programs";
import { todayKST } from "@/lib/utils";

/** 비회원 대시보드 — 브라우저(localStorage) 기록으로 같은 화면을 그린다. */
export function DashboardGuest({ welcome, error }: { welcome?: boolean; error?: string | null }) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<DashboardData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const today = todayKST();
    const { profile, targets, hasProfile } = guestProfile(state);

    const activeProgram = guestActiveProgram(state);
    let todayProgramWorkout: DashboardData["todayProgramWorkout"] = null;
    if (activeProgram) {
      const plan = guestProgramWorkouts(activeProgram.id, state).find(
        (w) => Number(w.weekday) === weekdayOf(today),
      );
      if (plan) {
        todayProgramWorkout = {
          id: plan.id,
          title: plan.title,
          category: plan.category,
          duration_min: plan.duration_min,
        };
      }
    }

    return {
      today,
      profile,
      targets,
      hasProfile,
      meals: guestMealsByDate(today, state),
      waters: guestWaterByDate(today, state),
      supplements: guestActiveSupplements(state),
      supplementLogs: guestSupplementLogsByDate(today, state),
      measuredWeightsDesc: guestMeasuredWeights(90, state),
      workouts: guestWorkoutsDesc(3, state),
      condition: guestConditionByDate(today, state),
      activeProgram,
      todayProgramWorkout,
      welcome: Boolean(welcome),
      error: error ?? null,
    };
  }, [version, welcome, error]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 기록을 불러오고 있습니다" />;
  return <DashboardView data={data} actions={actions} />;
}
