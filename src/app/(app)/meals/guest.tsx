"use client";

import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { MealsView, type MealsData } from "@/app/(app)/meals/view";
import { guestMealsByDate, guestPlansByDate, guestProfile } from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";
import { todayKST } from "@/lib/utils";

export function MealsGuest({
  date,
  tab,
  error,
}: {
  date: string;
  tab: "log" | "plan";
  error?: string | null;
}) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<MealsData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const day = date || todayKST();
    const { targets } = guestProfile(state);
    return {
      date: day,
      tab,
      targets,
      meals: guestMealsByDate(day, state),
      plans: guestPlansByDate(day, state),
      error: error ?? null,
    };
  }, [version, date, tab, error]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 식단을 불러오고 있습니다" />;
  return <MealsView data={data} actions={actions} />;
}
