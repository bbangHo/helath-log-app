"use client";

import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { WorkoutsView, type WorkoutsData } from "@/app/(app)/workouts/view";
import { guestSets, guestWorkoutsDesc } from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";
import { todayKST } from "@/lib/utils";

export function WorkoutsGuest({ date, error }: { date: string; error?: string | null }) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<WorkoutsData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const sessions = guestWorkoutsDesc(40, state);
    return {
      date: date || todayKST(),
      sessions,
      sets: guestSets(
        sessions.map((s) => s.session_id),
        state,
      ),
      error: error ?? null,
    };
  }, [version, date, error]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 운동 기록을 불러오고 있습니다" />;
  return <WorkoutsView data={data} actions={actions} />;
}
