"use client";

import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { BodyView, type BodyData } from "@/app/(app)/body/view";
import { guestConditionsDesc, guestProfile, guestWeightsDesc } from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";
import { todayKST } from "@/lib/utils";

export function BodyGuest({
  date,
  error,
}: {
  date: string;
  error?: string | null;
}) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<BodyData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const { profile } = guestProfile(state);
    return {
      date: date || todayKST(),
      profile,
      weights: guestWeightsDesc(40, state),
      conditions: guestConditionsDesc(14, state),
      error: error ?? null,
    };
  }, [version, date, error]);

  if (!data) return <GuestLoading label="이 브라우저에 저장된 체중 기록을 불러오고 있습니다" />;
  return <BodyView data={data} actions={actions} />;
}
