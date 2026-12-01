"use client";

import { useMemo } from "react";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { StatsView, type StatsData } from "@/app/(app)/stats/view";
import {
  guestConditionsInRange,
  guestMealsInRange,
  guestProfile,
  guestSets,
  guestWeightsInRange,
  guestWorkoutsInRange,
} from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";
import { guestRows } from "@/lib/guest/store";
import type { MealLog, WeightLog, WorkoutSession } from "@/lib/types";
import { rangeStart, type RangeKey } from "@/lib/stats";
import { todayKST } from "@/lib/utils";

export function StatsGuest({ range }: { range: RangeKey }) {
  const version = useGuestSnapshot();

  const data = useMemo<StatsData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const today = todayKST();
    const { profile, targets } = guestProfile(state);

    const candidates = [
      ...guestRows<WeightLog>(state, "weight_log").map((w) => w.date),
      ...guestRows<MealLog>(state, "meal_log").map((m) => m.date),
      ...guestRows<WorkoutSession>(state, "workout_session").map((w) => w.date),
    ].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));

    const earliest = candidates.length > 0 ? candidates.sort()[0] : null;
    const start = rangeStart(range, earliest, today);

    const workouts = guestWorkoutsInRange(start, today, state);

    return {
      range,
      today,
      start,
      profile,
      targets,
      weights: guestWeightsInRange(start, today, state),
      meals: guestMealsInRange(start, today, state),
      workouts,
      sets: guestSets(
        workouts.map((w) => w.session_id),
        state,
      ),
      conditions: guestConditionsInRange(start, today, state),
    };
  }, [version, range]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 기록으로 통계를 계산하고 있습니다" />;
  return <StatsView data={data} />;
}
