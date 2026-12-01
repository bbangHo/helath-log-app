"use client";

import { Card } from "@/components/ui";

/** 게스트 기록을 브라우저에서 읽어 오는 동안(하이드레이션 직전) 보여 주는 자리 */
export function GuestLoading({ label = "불러오는 중…" }: { label?: string }) {
  return (
    <div className="space-y-4">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-100" />
      <Card>
        <div className="space-y-2">
          <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-50" />
          <p className="pt-1 text-[11px] text-slate-400">{label}</p>
        </div>
      </Card>
      <Card>
        <div className="h-16 animate-pulse rounded-xl bg-slate-50" />
      </Card>
    </div>
  );
}
