"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useGuestActions } from "@/components/guest/actions";
import { GuestLoading } from "@/components/guest/loading";
import { useGuestSnapshot } from "@/components/guest/use-guest";
import { WorkoutDetailView, type WorkoutDetailData } from "@/app/(app)/workouts/detail-view";
import { Card, CardTitle } from "@/components/ui";
import { guestSession, guestSessionSets } from "@/lib/guest/query";
import { readGuest } from "@/lib/guest/store";

export function WorkoutDetailGuest({
  sessionId,
  error,
}: {
  sessionId: string;
  error?: string | null;
}) {
  const version = useGuestSnapshot();
  const actions = useGuestActions();

  const data = useMemo<WorkoutDetailData | null>(() => {
    if (version === null) return null;
    const state = readGuest();
    const session = guestSession(sessionId, state);
    if (!session) return null;
    return { session, sets: guestSessionSets(sessionId, state), error: error ?? null };
  }, [version, sessionId, error]);

  if (!data) {
    if (version !== null && !guestSession(sessionId)) {
      return (
        <div className="space-y-4">
          <Card>
            <CardTitle title="운동 기록을 찾을 수 없습니다" hint="이 브라우저에 저장된 기록에 없습니다" />
            <Link href="/workouts" className="text-xs font-medium text-brand-600 underline">
              운동 목록으로 돌아가기
            </Link>
          </Card>
        </div>
      );
    }
    return <GuestLoading label="이 브라우저에 저장된 운동 기록을 불러오고 있습니다" />;
  }

  return <WorkoutDetailView data={data} actions={actions} />;
}
